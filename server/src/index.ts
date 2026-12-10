import { createServer } from "node:https";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { config as loadEnv } from "dotenv";
import { streamText } from "ai";
import { google } from "@ai-sdk/google";
import { WebSocketServer, WebSocket } from "ws";
import * as Y from "yjs";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import * as syncProtocol from "y-protocols/sync";
import * as awarenessProtocol from "y-protocols/awareness";
import { saveUpdate } from "./db.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
loadEnv({ path: join(__dirname, "../.env") });

// Outer Yjs message types (y-websocket protocol)
const MSG_SYNC = 0;
const MSG_AWARENESS = 1;
const MSG_RUN = 4;
const MSG_RUN_EVENT = 5;

const PORT = 1234;
const certsDir = join(__dirname, "../certs");

type RunEvent =
  | { type: "start" }
  | { type: "chunk"; text: string }
  | { type: "end" }
  | { type: "error"; message: string }
  | { type: "snapshot"; text: string; running: boolean };

/** Send a run lifecycle event (start / chunk / end) to one socket. */
function sendRunEvent(ws: WebSocket, event: RunEvent) {
  if (ws.readyState !== WebSocket.OPEN) return;
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MSG_RUN_EVENT);
  encoding.writeVarString(encoder, JSON.stringify(event));
  ws.send(encoding.toUint8Array(encoder));
}

function broadcastRunEvent(room: Room, event: RunEvent) {
  for (const socket of room.sockets) {
    if (socket.readyState === WebSocket.OPEN) {
      sendRunEvent(socket, event);
    }
  }
}

function stopRoomRun(room: Room) {
  room.runAbort?.abort();
  room.runAbort = null;
}

function roomHasListeners(room: Room) {
  for (const socket of room.sockets) {
    if (socket.readyState === WebSocket.OPEN) return true;
  }
  return false;
}

// HTTPS server (needed for wss://) + simple /health for the client
const server = createServer(
  {
    cert: readFileSync(join(certsDir, "cert.pem")),
    key: readFileSync(join(certsDir, "key.pem")),
  },
  (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  },
);

const wss = new WebSocketServer({ server });
// alive flag per socket: true after connect/pong, cleared each ping cycle
const alive = new WeakMap<WebSocket, boolean>();
const pingInterval = setInterval(() => {
  for (const ws of wss.clients) {
    if (alive.get(ws) === false) {
      ws.terminate();
      continue;
    }
    alive.set(ws, false);
    ws.ping();
  }
}, 30000);

wss.on("close", () => {
  clearInterval(pingInterval);
});

// One shared Y.Doc + connected sockets per room name
type Room = {
  ydoc: Y.Doc;
  sockets: Set<WebSocket>;
  awareness: awarenessProtocol.Awareness;
  // awareness client IDs controlled by each socket
  clientIds: Map<WebSocket, Set<number>>;
  // active model stream for this room (abort only when room empties)
  runAbort: AbortController | null;
  run: { running: boolean; text: string };
};
const rooms = new Map<string, Room>();

wss.on("connection", (ws, request) => {
  console.log("connection");

  alive.set(ws, true);
  ws.on("pong", () => {
    alive.set(ws, true);
  });

  // Room name = URL path, e.g. wss://localhost:1234/<uuid> → uuid
  const roomId = new URL(
    request.url ?? "/",
    "https://localhost",
  ).pathname.replace(/^\/+/, "");

  // Reject empty / oversized / weird paths from untrusted clients
  if (!roomId || !/^[A-Za-z0-9_-]{1,64}$/.test(roomId)) {
    console.error("invalid room id", roomId);
    ws.close(1008, "invalid room");
    return;
  }

  let room = rooms.get(roomId);
  if (!room) {
    // First client in this room: create doc + socket set
    const ydoc = new Y.Doc();
    const sockets = new Set<WebSocket>();
    const awareness = new awarenessProtocol.Awareness(ydoc);
    const clientIds = new Map<WebSocket, Set<number>>();
    awareness.setLocalState(null);
    room = {
      ydoc,
      sockets,
      awareness,
      clientIds,
      runAbort: null,
      run: { running: false, text: "" },
    };
    rooms.set(roomId, room);

    // When the doc changes, wrap the update and fan it out to peers
    ydoc.on("update", (update, origin) => {
      saveUpdate(roomId, update);

      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_SYNC);
      syncProtocol.writeUpdate(encoder, update);
      const message = encoding.toUint8Array(encoder);

      for (const socket of sockets) {
        if (socket === origin) continue; // don't echo back to the sender
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(message);
        }
      }
    });

    awareness.on(
      "update",
      (
        {
          added,
          updated,
          removed,
        }: { added: number[]; updated: number[]; removed: number[] },
        origin: unknown,
      ) => {
        // Track which awareness client IDs belong to the socket that sent them
        if (origin instanceof WebSocket) {
          const ids = clientIds.get(origin) ?? new Set<number>();
          for (const id of added.concat(updated)) ids.add(id);
          for (const id of removed) ids.delete(id);
          clientIds.set(origin, ids);
        }

        const changedClients = added.concat(updated, removed);
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_AWARENESS);
        encoding.writeVarUint8Array(
          encoder,
          awarenessProtocol.encodeAwarenessUpdate(awareness, changedClients),
        );
        const message = encoding.toUint8Array(encoder);

        for (const socket of sockets) {
          if (socket === origin) continue;
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(message);
          }
        }
      },
    );
  }

  room.sockets.add(ws);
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
  if (room.run.running || room.run.text) {
    sendRunEvent(ws, {
        type: "snapshot",
        text: room.run.text,
        running: room.run.running,
      },
    );
  }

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
      const update = decoding.readVarUint8Array(decoder);
      awarenessProtocol.applyAwarenessUpdate(room.awareness, update, ws);
      return;
    }

    if (messageType === MSG_SYNC) {
      const reply = encoding.createEncoder();
      encoding.writeVarUint(reply, MSG_SYNC);
      // Apply message to the room doc; pass `ws` as origin for update fan-out
      syncProtocol.readSyncMessage(decoder, reply, room.ydoc, ws);

      // Only send if readSyncMessage wrote a reply (e.g. SyncStep2)
      if (encoding.length(reply) > 1) {
        ws.send(encoding.toUint8Array(reply));
      }
      return;
    }

    // Stream Gemini output for the shared editor prompt
    if (messageType === MSG_RUN) {
      stopRoomRun(room);
      const ac = new AbortController();
      room.runAbort = ac;

      void (async () => {
        try {
          // Must match client: ydoc.getText("codemirror")
          const prompt = room.ydoc.getText("codemirror").toString().trim();
          if (!prompt) {
            room.run.running = false;
            broadcastRunEvent(room, {
              type: "error",
              message: "Prompt is empty",
            });
            return;
          }

          room.run.running = true;
          room.run.text = "";
          broadcastRunEvent(room, { type: "start" });

          const result = streamText({
            model: google("gemini-3.8-flash"),
            prompt,
            abortSignal: ac.signal,
          });

          for await (const text of result.textStream) {
            if (ac.signal.aborted) break;
            // Only cancel when nobody is left to receive the stream
            if (!roomHasListeners(room)) {
              ac.abort();
              break;
            }
            room.run.text += text;
            // Broadcast only the new piece; client concatenates
            broadcastRunEvent(room, { type: "chunk", text });
          }

          if (!ac.signal.aborted && roomHasListeners(room)) {
            broadcastRunEvent(room, { type: "end" });
          }
        } catch (err) {
          if (ac.signal.aborted) return;
          const message = err instanceof Error ? err.message : "run failed";
          broadcastRunEvent(room, { type: "error", message });
        } finally {
          room.run.running = false;
          if (room.runAbort === ac) room.runAbort = null;
        }
      })();
    }
  });

  // Drop socket; clear its awareness so peers' cursors disappear
  ws.on("close", () => {
    const ids = Array.from(room.clientIds.get(ws) ?? []);
    room.clientIds.delete(ws);
    room.sockets.delete(ws);

    if (ids.length > 0) {
      awarenessProtocol.removeAwarenessStates(room.awareness, ids, null);
    }

    // Abort the model only when the room is empty
    if (room.sockets.size === 0) {
      stopRoomRun(room);
      room.awareness.destroy();
      room.ydoc.destroy();
      rooms.delete(roomId);
    }
  });
});

server.listen(PORT, () => {
  console.log(`server listening on https://localhost:${PORT}`);
});
