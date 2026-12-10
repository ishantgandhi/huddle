// Handles incoming awareness (cursor/presence) messages. Called from index.ts message routing.

import { WebSocket } from "ws";
import * as decoding from "lib0/decoding";
import * as awarenessProtocol from "y-protocols/awareness";
import type { Room } from "../types.js";

/** Apply a client's awareness update to the room. Used by index.ts. */
export function handleAwareness(
  ws: WebSocket,
  decoder: decoding.Decoder,
  room: Room,
) {
  const update = decoding.readVarUint8Array(decoder);
  awarenessProtocol.applyAwarenessUpdate(room.awareness, update, ws);
}
