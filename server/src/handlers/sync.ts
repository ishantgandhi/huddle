// Handles incoming sync messages and replies when needed. Called from index.ts message routing.

import { WebSocket } from "ws";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import * as syncProtocol from "y-protocols/sync";
import { MSG_SYNC } from "../constants.js";
import type { Room } from "../types.js";

/** Apply a client sync message to the room doc and send any reply. Used by index.ts. */
export function handleSync(
  ws: WebSocket,
  decoder: decoding.Decoder,
  room: Room,
) {
  const reply = encoding.createEncoder();
  encoding.writeVarUint(reply, MSG_SYNC);
  // Apply message to the room doc; pass `ws` as origin for update fan-out
  syncProtocol.readSyncMessage(decoder, reply, room.ydoc, ws);

  // Only send if readSyncMessage wrote a reply (e.g. SyncStep2)
  if (encoding.length(reply) > 1) {
    ws.send(encoding.toUint8Array(reply));
  }
}
