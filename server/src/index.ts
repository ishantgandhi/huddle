import { createServer } from "node:https";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { WebSocketServer, WebSocket } from "ws";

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
const rooms = new Map<string, Set<WebSocket>>();

wss.on("connection", (ws, request) => {
  console.log("connection");

  const roomId = new URL(request.url ?? "/", "https://localhost").pathname
    .replace(/^\/+/, "");

  if (!roomId) {
    console.error("no room id");
    ws.close();
    return;
  }

  let room = rooms.get(roomId);
  if (!room) {
    room = new Set<WebSocket>();
    rooms.set(roomId, room);
  }
  room.add(ws);
  console.log(`joined room: ${roomId} (${room.size} clients)`);

  ws.on("error", console.error);

  ws.on("message", (data, isBinary) => {
    const payload = isBinary ? data : data.toString();
    console.log(`message in ${roomId}:`, typeof payload === "string" ? payload : "[binary]");

    for (const other of room) {
      if (other !== ws && other.readyState === WebSocket.OPEN) {
        other.send(payload);
      }
    }
  });

  ws.on("close", () => {
    room?.delete(ws);
    if (room.size === 0) rooms.delete(roomId);
    console.log(`left room: ${roomId} (${room?.size} clients)`);
  });
});

server.listen(PORT, () => {
  console.log(`server listening on https://localhost:${PORT}`);
});
