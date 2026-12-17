// Entry point: builds HTTP(S) + WebSocket servers and wires connections. Started by npm run dev / npm start.

import { WebSocketServer } from "ws";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import * as syncProtocol from "y-protocols/sync";
import * as awarenessProtocol from "y-protocols/awareness";
import { MSG_SYNC, MSG_AWARENESS, MSG_RUN, MSG_HELLO, MSG_SHARE_KEY, MSG_LOCK } from "./constants.js";
import { config } from "./config.js";
import { createAppServer, usesTls } from "./http.js";
import { alive, startHeartbeat } from "./heartbeat.js";
import { compactRoom } from "./db.js";
import { rooms, createRoom } from "./rooms.js";
import { parseRunOptions, sendRoomEvent, sendRunEvent } from "./protocol.js";
import { handleSync } from "./handlers/sync.js";
import { handleAwareness } from "./handlers/awareness.js";
import { handleHello } from "./handlers/hello.js";
import handleShareKey from "./handlers/sharekey.js";
import { handleLock } from "./handlers/lock.js";
import { handleRun, stopRoomRun } from "./handlers/run.js";
import type { RunOptions } from "./types.js";

/** HTTP(S) server shared with the WebSocket layer. */
const server = createAppServer();

/** WebSocket server attached to the HTTP(S) server. */
const wss = new WebSocketServer({ server, maxPayload: 1_000_000 });
startHeartbeat(wss);

wss.on("connection", (ws, request) => {
  console.log("connection");

  alive.set(ws, true);
  ws.on("pong", () => {
    alive.set(ws, true);
  });

  // Room name = URL path, e.g. wss://localhost:1234/<uuid> → uuid
  const url = new URL(request.url ?? "/", "https://localhost");
  const roomId = url.pathname.replace(/^\/+/, "");
  const userId = url.searchParams.get("userId");

  // Reject empty / oversized / weird paths from untrusted clients
  if (!roomId || !/^[A-Za-z0-9_-]{1,64}$/.test(roomId)) {
    console.error("invalid room id", roomId);
    ws.close(1008, "invalid room");
    return;
  }

  if (!userId) {
    console.error("no user id", roomId);
    ws.close(1008, "no user id");
    return;
  }

  let room = rooms.get(roomId);
  if (!room) {
    room = createRoom(roomId);
  } else if (room.sockets.size >= 20) {
    console.error("room full", roomId);
    ws.close(1008, "room full");
    return;
  }

  if (room.locked && !room.members.has(userId)) {
    console.error("room locked", roomId, userId);
    ws.close(1008, "room locked");
    return;
  }

  room.sockets.add(ws);
  room.members.add(userId);
  room.clientIds.set(ws, new Set());

  // Kick off sync: send SyncStep1 so the client can reply with missing state
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MSG_SYNC);
  syncProtocol.writeSyncStep1(encoder, room.ydoc);
  ws.send(encoding.toUint8Array(encoder));

  // Catch up the new joiner on existing cursors/presence
  const states = room.awareness.getStates();
  if (states.size > 0) {
    const awarenessEncoder = encoding.createEncoder();
    encoding.writeVarUint(awarenessEncoder, MSG_AWARENESS); // message type = awareness
    encoding.writeVarUint8Array(
      awarenessEncoder,
      // encode every client currently in the room
      awarenessProtocol.encodeAwarenessUpdate(
        room.awareness,
        Array.from(states.keys()),
      ),
    );
    ws.send(encoding.toUint8Array(awarenessEncoder)); // send only to this socket
  }

  console.log(`joined room: ${roomId} (${room.sockets.size} clients)`);

  // Always send a snapshot so reconnecting clients un-stick their Run button
  sendRunEvent(ws, {
    type: "snapshot",
    text: room.run.text,
    running: room.run.running,
    ...(room.run.stats ? { stats: room.run.stats } : {}),
  });

  ws.on("error", console.error);

  // Handle incoming Yjs sync frames from this client
  ws.on("message", (data) => {
    const bytes =
      data instanceof Uint8Array
        ? data
        : new Uint8Array(data as unknown as ArrayBuffer);
    const decoder = decoding.createDecoder(bytes);
    const messageType = decoding.readVarUint(decoder);

    if (messageType === MSG_AWARENESS) {
      handleAwareness(ws, decoder, room);
      return;
    }

    if (messageType === MSG_SYNC) {
      handleSync(ws, decoder, room);
      return;
    }

    if (messageType === MSG_HELLO) {
      const text = decoding.readVarString(decoder);
      handleHello(ws, room, roomId, text);
      return;
    }

    if (messageType === MSG_SHARE_KEY) {
      const text = decoding.readVarString(decoder);
      handleShareKey(ws, room, text);
      return;
    }

    if (messageType === MSG_LOCK) {
      const text = decoding.readVarString(decoder);
      handleLock(ws, room, text);
      return;
    }

    if (messageType === MSG_RUN) {
      // Optional payload: { apiKey, senderId, senderName } after the type byte
      let options: RunOptions | null = null;
      if (decoding.hasContent(decoder)) {
        options = parseRunOptions(decoding.readVarString(decoder));
      }
      handleRun(ws, room, options);
    }
  });

  // Drop socket; clear its awareness so peers' cursors disappear
  ws.on("close", () => {
    const ids = Array.from(room.clientIds.get(ws) ?? []);
    room.clientIds.delete(ws);
    room.sockets.delete(ws);
    const wasHost = room.hosts.delete(ws);

    // Last host left: drop the shared key and tell whoever is still here
    if (wasHost && room.hosts.size === 0) {
      room.sharedKey = null;
      for (const socket of room.sockets) {
        sendRoomEvent(socket, { type: "shared_key", active: false });
      }
    }

    if (ids.length > 0) {
      awarenessProtocol.removeAwarenessStates(room.awareness, ids, null);
    }

    // Abort the model only when the room is empty
    if (room.sockets.size === 0) {
      stopRoomRun(room);
      room.awareness.destroy();
      room.ydoc.destroy();
      rooms.delete(roomId);
      // Defer so a reconnect in this tick can recreate the room first
      setImmediate(() => {
        if (rooms.has(roomId)) return;
        compactRoom(roomId);
      });
    }
  });
});

server.listen(config.PORT, config.HOST, () => {
  const scheme = usesTls ? "https" : "http";
  console.log(
    `server listening on ${scheme}://${config.HOST ?? "localhost"}:${config.PORT}`,
  );
});
