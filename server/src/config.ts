// Reads environment variables once and exports one config object. Imported by index.ts, http.ts and db.ts.

import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";

// Load server/.env here (not in index.ts) because imports run before the importer's own code.
// Existing process env wins, so values set by the host or the dev script are never overridden.
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
loadEnv({ path: join(root, ".env") });

/** Env var as a trimmed string, or undefined if missing or blank. */
function read(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

/** Relative paths in env vars are resolved from the folder the server was started in. */
function readPath(name: string): string | undefined {
  const value = read(name);
  return value ? resolve(value) : undefined;
}

function readPort(): number {
  const raw = read("PORT");
  if (raw === undefined) return 1234;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid PORT "${raw}": expected an integer from 0 to 65535`);
  }
  return port;
}

const certPath = readPath("CERT_PATH");
const keyPath = readPath("KEY_PATH");
if (Boolean(certPath) !== Boolean(keyPath)) {
  console.warn(
    "Only one of CERT_PATH and KEY_PATH is set; both are needed for HTTPS. Falling back to plain HTTP.",
  );
}

export const config = {
  /** Port the HTTP(S) and WebSocket servers listen on. */
  PORT: readPort(),
  /** Interface to bind. Undefined = Node's default (all interfaces), same as before. */
  HOST: read("HOST"),
  /** SQLite file. Defaults to server/huddle.db. */
  DB_PATH: readPath("DB_PATH") ?? join(root, "huddle.db"),
  /** TLS certificate and key. HTTPS is used only when both are set. */
  CERT_PATH: certPath,
  KEY_PATH: keyPath,
};
