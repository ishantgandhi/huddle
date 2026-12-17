// Shared types for a collaboration room and run events. Used by rooms, protocol, and handlers.

import type { WebSocket } from "ws";
import type * as Y from "yjs";
import type * as awarenessProtocol from "y-protocols/awareness";

/** Timing and token counts for a finished model run. Used by room state and run events. */
export type RunStats = {
  ttftMs: number;
  totalMs: number;
  inputTokens?: number;
  outputTokens?: number;
};

/** One chat turn in ydoc.getArray("messages"). Used by handlers/run.ts. */
export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  senderId: string;
  senderName: string;
  ts: number;
  stats?: RunStats;
  runId?: string;
};

/** Events the server sends about a model run. Used by protocol.ts and handlers/run.ts. */
export type RunEvent =
  | { type: "start"; runId: string }
  | { type: "chunk"; text: string }
  | { type: "end"; stats?: RunStats }
  | { type: "error"; message: string }
  | { type: "snapshot"; text: string; running: boolean; stats?: RunStats }
  | { type: "busy" }
  | { type: "needs_key" }
  | { type: "not_host" }
  | {type : "no_shared_key"}
  | {type : "cooldown"};

// One shared Y.Doc + connected sockets per room name
/** Everything the server keeps for one room. Used by rooms.ts, protocol.ts, and all handlers. */
export type Room = {
  ydoc: Y.Doc;
  sockets: Set<WebSocket>;
  awareness: awarenessProtocol.Awareness;
  // awareness client IDs controlled by each socket
  clientIds: Map<WebSocket, Set<number>>;
  // active model stream for this room (abort only when room empties)
  runAbort: AbortController | null;
  run: { running: boolean; text: string; stats: RunStats | null };
  settings: { mode: Mode; hostTokenHash: string } | null;
  hosts: Set<WebSocket>;
  sharedKey: string | null;
  lastRunAt: number;
  locked: boolean;
  members: Set<string>;
  
};

export type RunOptions = {
  apiKey?: string;
  senderId?: string;
  senderName?: string;
};

export const MODES = ["host-runs", "shared-key", "own-key"] as const;
export type Mode = (typeof MODES)[number];