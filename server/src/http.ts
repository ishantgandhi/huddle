// HTTPS server with CORS and /health. Created in index.ts and shared with the WebSocket server.

import { createServer } from "node:https";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

/** Folder with the TLS cert and key files next to this package. */
const certsDir = join(dirname(fileURLToPath(import.meta.url)), "../certs");

/** Build the HTTPS server the websocket layer hangs off. Used by index.ts. */
export function createHttpsServer() {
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

  return server;
}
