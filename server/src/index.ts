import { createServer } from "node:https";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { WebSocketServer, WebSocket } from "ws";
import * as Y from "yjs";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import * as syncProtocol from "y-protocols/sync";

// Outer Yjs message type: 0 = sync (awareness would be 1)
const MSG_SYNC = 0;

const PORT = 1234;
const certsDir = join(dirname(fileURLToPath(import.meta.url)), "../certs");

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

// One shared Y.Doc + connected sockets per room name
type Room = {
  ydoc: Y.Doc;
  sockets: Set<WebSocket>;
};
const rooms = new Map<string, Room>();

wss.on("connection", (ws, request) => {
  console.log("connection");

  // Room name = URL path, e.g. wss://localhost:1234/demo → "demo"
  const roomId = new URL(
    request.url ?? "/",
    "https://localhost",
  ).pathname.replace(/^\/+/, "");

  if (!roomId) {
    console.error("no room id");
    ws.close();
    return;
  }

  let room = rooms.get(roomId);
  if (!room) {
    // First client in this room: create doc + socket set
    const ydoc = new Y.Doc();
    const sockets = new Set<WebSocket>();
    room = { ydoc, sockets };
    rooms.set(roomId, room);

    // When the doc changes, wrap the update and fan it out to peers
    ydoc.on("update", (update, origin) => {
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
  }

  room.sockets.add(ws);

  // Kick off sync: send SyncStep1 so the client can reply with missing state
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MSG_SYNC);
  syncProtocol.writeSyncStep1(encoder, room.ydoc);
  ws.send(encoding.toUint8Array(encoder));

  console.log(`joined room: ${roomId} (${room.sockets.size} clients)`);

  ws.on("error", console.error);

  // Handle incoming Yjs sync frames from this client
  ws.on("message", (data) => {
    const bytes =
      data instanceof Uint8Array
        ? data
        : new Uint8Array(data as unknown as ArrayBuffer);
    const decoder = decoding.createDecoder(bytes);
    const messageType = decoding.readVarUint(decoder);

    if (messageType !== MSG_SYNC) return;

    const reply = encoding.createEncoder();
    encoding.writeVarUint(reply, MSG_SYNC);
    // Apply message to the room doc; pass `ws` as origin for update fan-out
    syncProtocol.readSyncMessage(decoder, reply, room.ydoc, ws);

    // Only send if readSyncMessage wrote a reply (e.g. SyncStep2)
    if (encoding.length(reply) > 1) {
      ws.send(encoding.toUint8Array(reply));
    }
  });

  // Drop socket; destroy room when empty
  ws.on("close", () => {
    room.sockets.delete(ws);
    if (room.sockets.size === 0) {
      room.ydoc.destroy();
      rooms.delete(roomId);
    }
  });
});

server.listen(PORT, () => {
  console.log(`server listening on https://localhost:${PORT}`);
});
