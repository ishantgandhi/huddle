// Helpers that encode and send run events over websockets. Used by index.ts and handlers/run.ts.

import { WebSocket } from "ws";
import * as encoding from "lib0/encoding";
import { MSG_RUN_EVENT } from "./constants.js";
import type { Room, RunEvent, RunOptions } from "./types.js";

const MAX_SENDER_ID = 64;
const MAX_SENDER_NAME = 24;

/** Parse the optional Run JSON payload; only keep well-typed, length-capped fields. */
export function parseRunOptions(raw: string): RunOptions | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const o = parsed as Record<string, unknown>;
    const options: RunOptions = {};
    if (typeof o.apiKey === "string") options.apiKey = o.apiKey;
    if (typeof o.senderId === "string") {
      options.senderId = o.senderId.slice(0, MAX_SENDER_ID);
    }
    if (typeof o.senderName === "string") {
      options.senderName = o.senderName.slice(0, MAX_SENDER_NAME);
    }
    return options;
  } catch {
    return null;
  }
}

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
