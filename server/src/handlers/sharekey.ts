import { WebSocket } from "ws";
import { Room } from "../types.js";
import { parseShareKey, sendRoomEvent } from "../protocol.js";

export default function handleShareKey(ws: WebSocket, room: Room, text: string) {
  if (!room.hosts.has(ws)) {
    return;
  }
  if (room.settings?.mode !== "shared-key") {
    return;
  }

  const key = parseShareKey(text);
  if (key === undefined) return;

  room.sharedKey = key;

  // Only the active flag goes out; the key itself never leaves the server
  for (const socket of room.sockets) {
    sendRoomEvent(socket, { type: "shared_key", active: room.sharedKey !== null });
  }
}
