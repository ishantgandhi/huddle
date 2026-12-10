// Helpers that encode and send run events over websockets. Used by index.ts and handlers/run.ts.

import { WebSocket } from "ws";
import * as encoding from "lib0/encoding";
import { MSG_RUN_EVENT } from "./constants.js";
import type { Room, RunEvent } from "./types.js";

/** Send a run lifecycle event (start / chunk / end) to one socket. */
export function sendRunEvent(ws: WebSocket, event: RunEvent) {
  if (ws.readyState !== WebSocket.OPEN) return;
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MSG_RUN_EVENT);
  encoding.writeVarString(encoder, JSON.stringify(event));
  ws.send(encoding.toUint8Array(encoder));
}

/** Send the same run event to every open socket in a room. Used after model chunks. */
export function broadcastRunEvent(room: Room, event: RunEvent) {
  for (const socket of room.sockets) {
    if (socket.readyState === WebSocket.OPEN) {
      sendRunEvent(socket, event);
    }
  }
}
