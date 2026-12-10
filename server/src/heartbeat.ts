// Keeps track of which sockets still answer pings. Started from index.ts with the WebSocket server.

import { WebSocketServer, WebSocket } from "ws";

// alive flag per socket: true after connect/pong, cleared each ping cycle
/** Map of socket → still-alive flag. Updated on connect/pong in index.ts. */
export const alive = new WeakMap<WebSocket, boolean>();

/** Start the 30s ping loop and clear it when the websocket server closes. Used by index.ts. */
export function startHeartbeat(wss: WebSocketServer) {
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
}
