import { createServer } from "node:https";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { WebSocketServer, WebSocket } from "ws";
import * as Y from "yjs";

const PORT = 1234;
const certsDir = join(dirname(fileURLToPath(import.meta.url)), "../certs");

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
type Room = {
  ydoc: Y.Doc;
  sockets: Set<WebSocket>;
};
const rooms = new Map<string, Room>();

wss.on("connection", (ws, request) => {
  console.log("connection");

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
    room = { ydoc: new Y.Doc(), sockets: new Set() };
    rooms.set(roomId, room);
  }
  room.sockets.add(ws);
  console.log(`joined room: ${roomId} (${room.sockets.size} clients)`);

  ws.on("error", console.error);

  ws.on("message", (data, isBinary) => {
    const payload = isBinary ? data : data.toString();
    console.log(
      `message in ${roomId}:`,
      typeof payload === "string" ? payload : "[binary]",
    );

    for (const other of room.sockets) {
      if (other !== ws && other.readyState === WebSocket.OPEN) {
        other.send(payload);
      }
    }
  });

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
