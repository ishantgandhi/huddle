import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import * as Y from "yjs";
import { config } from "./config.js";
import { MODES, type Mode } from "./types.js";

// better-sqlite3 won't create missing folders
mkdirSync(dirname(config.DB_PATH), { recursive: true });
const db = new Database(config.DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS updates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room TEXT NOT NULL,
    data BLOB NOT NULL,
    timestamp INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS room_settings (
    room TEXT PRIMARY KEY,
    host_token_hash TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'host-runs'
  );
`);

const insertUpdate = db.prepare(
  `INSERT INTO updates (room, data, timestamp) VALUES (?, ?, ?)`,
);

const getRoomSettingsStmt = db.prepare(
  `SELECT host_token_hash, mode FROM room_settings WHERE room = ?`,
);

const claimRoomStmt = db.prepare(
  `INSERT OR IGNORE INTO room_settings (room, host_token_hash, mode) VALUES (?, ?, ?)`,
);

const getUpdatesStmt = db.prepare(
  `SELECT data FROM updates WHERE room = ? ORDER BY id ASC`,
);

const deleteUpdatesStmt = db.prepare(`DELETE FROM updates WHERE room = ?`);

export function saveUpdate(roomId: string, update: Uint8Array) {
  insertUpdate.run(roomId, update, Date.now());
}

/** Persisted Yjs updates for a room, oldest first. Empty if none. */
export function loadUpdates(roomId: string): Uint8Array[] {
  const rows = getUpdatesStmt.all(roomId) as { data: Buffer }[];
  return rows.map((row) => new Uint8Array(row.data));
}

/** Persisted host token hash + mode, or null if this room has no settings row yet. */
export function getRoomSettings(
  roomId: string,
): { hostTokenHash: string; mode: Mode } | null {
  const row = getRoomSettingsStmt.get(roomId) as
    | { host_token_hash: string; mode: string }
    | undefined;
  if (!row) return null;

  const mode: Mode = MODES.includes(row.mode as Mode)
    ? (row.mode as Mode)
    : "own-key";

  return { hostTokenHash: row.host_token_hash, mode };
}

/** First claim wins. True only if this call inserted the row. */
export function claimRoom(
  roomId: string,
  hostTokenHash: string,
  mode: Mode,
): boolean {
  const info = claimRoomStmt.run(roomId, hostTokenHash, mode);
  return info.changes === 1;
}

/** Merge a room's update log into one row. No-op if 0–1 rows. */
export function compactRoom(roomId: string) {
  const rows = getUpdatesStmt.all(roomId) as { data: Buffer }[];
  if (rows.length <= 1) return;

  const doc = new Y.Doc();
  for (const row of rows) {
    Y.applyUpdate(doc, new Uint8Array(row.data));
  }
  const merged = Y.encodeStateAsUpdate(doc);
  doc.destroy();

  db.transaction(() => {
    deleteUpdatesStmt.run(roomId);
    insertUpdate.run(roomId, merged, Date.now());
  })();
}