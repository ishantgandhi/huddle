// Helpers that encode and send run events over websockets. Used by index.ts and handlers/run.ts.

import { WebSocket } from "ws";
import * as encoding from "lib0/encoding";
import { MSG_RUN_EVENT, MSG_ROOM_EVENT, MSG_SHARE_KEY } from "./constants.js";
import type { Room, RunEvent, RunOptions, Mode } from "./types.js";
import { MODES } from "./types.js";

const MAX_SENDER_ID = 64;
const MAX_SENDER_NAME = 24;
const MIN_HOST_TOKEN = 16;
const MAX_HOST_TOKEN = 200;



/** Room lifecycle / settings events pushed to one client. */
export type RoomEvent =
  | { type: "settings"; mode: Mode; isHost: boolean }
  | { type: "shared_key"; active: boolean }
  | { type: "locked"; locked: boolean };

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

/**
 * Parse the hello payload. Invalid or missing fields become null — callers treat
 * no token as guest and no mode on a claim as own-key.
 */
export function parseHello(text: string): {
  hostToken: string | null;
  mode: Mode | null;
} {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") {
      return { hostToken: null, mode: null };
    }
    const o = parsed as Record<string, unknown>;

    let hostToken: string | null = null;
    if (
      typeof o.hostToken === "string" &&
      o.hostToken.length >= MIN_HOST_TOKEN &&
      o.hostToken.length <= MAX_HOST_TOKEN
    ) {
      hostToken = o.hostToken;
    }

    let mode: Mode | null = null;
    if (typeof o.mode === "string" && MODES.includes(o.mode as Mode)) {
      mode = o.mode as Mode;
    }

    return { hostToken, mode };
  } catch {
    return { hostToken: null, mode: null };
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

/** Send a room settings event to one socket. */
export function sendRoomEvent(ws: WebSocket, event: RoomEvent) {
  if (ws.readyState !== WebSocket.OPEN) return;
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MSG_ROOM_EVENT);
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

/** Parse { apiKey }: a string = share it, null = stop sharing, undefined = invalid payload. */
export function parseShareKey(text: string): string | null | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") return undefined;
    const apiKey = (parsed as Record<string, unknown>).apiKey;
    if (apiKey === null) return null;
    if (typeof apiKey === "string" && apiKey.trim()) return apiKey.trim();
    return undefined;
  } catch {
    return undefined;
  }
}