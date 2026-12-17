// Where the Huddle server lives. Set VITE_SERVER_URL at build time; defaults to the local dev server.

const raw = import.meta.env.VITE_SERVER_URL?.trim() || "https://localhost:1234";

/** HTTP base for fetch calls, e.g. https://localhost:1234 (no trailing slash). */
export const SERVER_URL = raw.replace(/\/+$/, "");

/** WebSocket base: wss for an https server, ws otherwise. */
export const WS_URL = SERVER_URL.replace(
  /^[a-z][a-z0-9+.-]*:\/\//i,
  SERVER_URL.startsWith("https") ? "wss://" : "ws://",
);
