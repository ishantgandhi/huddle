// Room map and room creation (shared doc, awareness, db saves). Used by index.ts on each connection.

import { WebSocket } from "ws";
import * as Y from "yjs";
import * as encoding from "lib0/encoding";
import * as syncProtocol from "y-protocols/sync";
import * as awarenessProtocol from "y-protocols/awareness";
import { getRoomSettings, loadUpdates, saveUpdate } from "./db.js";
import { MSG_SYNC, MSG_AWARENESS } from "./constants.js";
import type { Room } from "./types.js";

/** All live rooms keyed by room id. Looked up and updated from index.ts. */
export const rooms = new Map<string, Room>();

/** Create a new room with a shared doc and wire its update listeners. Called from index.ts. */
export function createRoom(roomId: string): Room {
  // First client in this room: create doc + socket set
  const ydoc = new Y.Doc();
  // Replay before the update listener so load doesn't re-append every row
  for (const update of loadUpdates(roomId)) {
    Y.applyUpdate(ydoc, update);
  }
  const sockets = new Set<WebSocket>();
  const awareness = new awarenessProtocol.Awareness(ydoc);
  const clientIds = new Map<WebSocket, Set<number>>();
  awareness.setLocalState(null);
  const room: Room = {
    ydoc,
    sockets,
    awareness,
    clientIds,
    runAbort: null,
    run: { running: false, text: "", stats: null },
    settings: getRoomSettings(roomId),
    hosts: new Set(),
    sharedKey: null,
    lastRunAt: 0,
    locked: false,
    members: new Set(),
  };
  rooms.set(roomId, room);

  // When the doc changes, wrap the update and fan it out to peers
  ydoc.on("update", (update, origin) => {
    saveUpdate(roomId, update);

    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_SYNC);
    syncProtocol.writeUpdate(encoder, update);
    const message = encoding.toUint8Array(encoder);

    for (const socket of sockets) {
      if (socket === origin) continue; // don't echo back to the sender
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(message);
      }
    }
  });

  awareness.on(
    "update",
    (
      {
        added,
        updated,
        removed,
      }: { added: number[]; updated: number[]; removed: number[] },
      origin: unknown,
    ) => {
      // Track which awareness client IDs belong to the socket that sent them
      if (origin instanceof WebSocket) {
        const ids = clientIds.get(origin) ?? new Set<number>();
        for (const id of added.concat(updated)) ids.add(id);
        for (const id of removed) ids.delete(id);
        clientIds.set(origin, ids);
      }

      const changedClients = added.concat(updated, removed);
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_AWARENESS);
      encoding.writeVarUint8Array(
        encoder,
        awarenessProtocol.encodeAwarenessUpdate(awareness, changedClients),
      );
      const message = encoding.toUint8Array(encoder);

      for (const socket of sockets) {
        if (socket === origin) continue;
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(message);
        }
      }
    },
  );

  return room;
}
