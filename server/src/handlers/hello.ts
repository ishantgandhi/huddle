// Handles hello: claim or prove host, then send settings. Called from index.ts.

import type { WebSocket } from "ws";
import { claimRoom, getRoomSettings } from "../db.js";
import { hashToken, tokensMatch } from "../hostToken.js";
import { parseHello, sendRoomEvent } from "../protocol.js";
import type { Room } from "../types.js";

/** Claim or rejoin as host when a token is present; always reply with settings. */
export function handleHello(
  ws: WebSocket,
  room: Room,
  roomId: string,
  text: string,
) {
  const { hostToken, mode } = parseHello(text);

  if (!room.settings && hostToken) {
    const claimMode = mode ?? "own-key";
    const hostTokenHash = hashToken(hostToken);
    if (claimRoom(roomId, hostTokenHash, claimMode)) {
      room.settings = { hostTokenHash, mode: claimMode };
      room.hosts.add(ws);
    } else {
      // Lost the race — load the winner's row and fall through to match
      room.settings = getRoomSettings(roomId);
    }
  }

  if (room.settings && hostToken && !room.hosts.has(ws)) {
    if (tokensMatch(hostToken, room.settings.hostTokenHash)) {
      room.hosts.add(ws);
    }
  }

  sendRoomEvent(ws, {
    type: "settings",
    mode: room.settings?.mode ?? "own-key",
    isHost: room.hosts.has(ws),
  });
  // Late joiners need to know whether a shared key is already active
  sendRoomEvent(ws, { type: "shared_key", active: room.sharedKey !== null });
  sendRoomEvent(ws, { type: "locked", locked: room.locked });
}
