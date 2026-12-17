// Host-only: set room.locked and tell everyone. Called from index.ts on MSG_LOCK.

import type { WebSocket } from "ws";
import { sendRoomEvent } from "../protocol.js";
import type { Room } from "../types.js";

/** Parse { locked: boolean }; undefined means invalid payload. */
function parseLock(text: string): boolean | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") return undefined;
    const locked = (parsed as Record<string, unknown>).locked;
    if (typeof locked !== "boolean") return undefined;
    return locked;
  } catch {
    return undefined;
  }
}

/** Flip room.locked if the sender is a host; broadcast to all sockets. */
export function handleLock(ws: WebSocket, room: Room, text: string) {
  if (!room.hosts.has(ws)) { 
    return;
  }

  const locked = parseLock(text);
  if (locked === undefined) return;

  room.locked = locked;

  for (const socket of room.sockets) {
    sendRoomEvent(socket, { type: "locked", locked: room.locked });
  }
}
