import Database from "better-sqlite3";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MODES, type Mode } from "./types.js";

const dbPath = join(dirname(fileURLToPath(import.meta.url)), "../huddle.db");
const db = new Database(dbPath);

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

export function saveUpdate(roomId: string, update: Uint8Array) {
  insertUpdate.run(roomId, update, Date.now());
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