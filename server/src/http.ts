// HTTP(S) server with CORS and /health. Created in index.ts and shared with the WebSocket server.

import { createServer as createHttpServer, type RequestListener } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { readFileSync } from "node:fs";
import { config } from "./config.js";
import { rooms } from "./rooms.js";

/** CORS + /health + room access preflight. */
const handler: RequestListener = (req, res) => {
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

  // Invite join screen: can this userId enter without opening a WebSocket?
  if (req.method === "GET" && req.url) {
    const url = new URL(req.url, "http://localhost");
    const match = /^\/room\/([^/]+)\/access$/.exec(url.pathname);
    if (match) {
      const roomId = match[1]!;
      const userId = url.searchParams.get("userId");
      const room = rooms.get(roomId);
      const blocked =
        Boolean(room?.locked) && (!userId || !room!.members.has(userId));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify(
          blocked ? { ok: false, reason: "locked" } : { ok: true },
        ),
      );
      return;
    }
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "not found" }));
};

/** True when both CERT_PATH and KEY_PATH are set. */
export const usesTls = Boolean(config.CERT_PATH && config.KEY_PATH);

/** Build the server the websocket layer hangs off: HTTPS (wss://) if certs are configured, else plain HTTP. */
export function createAppServer() {
  if (config.CERT_PATH && config.KEY_PATH) {
    return createHttpsServer(
      {
        cert: readFileSync(config.CERT_PATH),
        key: readFileSync(config.KEY_PATH),
      },
      handler,
    );
  }
  return createHttpServer(handler);
}
