import Database from "better-sqlite3";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dbPath = join(dirname(fileURLToPath(import.meta.url)), "../huddle.db");
const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS updates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room TEXT NOT NULL,
    data BLOB NOT NULL,
    timestamp INTEGER NOT NULL
  )
`);

const insertUpdate = db.prepare(
  `INSERT INTO updates (room, data, timestamp) VALUES (?, ?, ?)`,
);

export function saveUpdate(roomId: string, update: Uint8Array) {
  insertUpdate.run(roomId, update, Date.now());
}
