/** Shared client types for presence, connection, and run UI. */

export type PresencePerson = {
  userId: string;
  name: string;
  /** Unique 0–19 seat in the room (color + shape). */
  avatarSlot?: number;
  /** True when this person proved host via hello (shared over awareness). */
  isHost?: boolean;
};
export type ConnStatus = "connected" | "connecting" | "disconnected";
export type RunStatus = "idle" | "running" | "done";
export type RunStats = {
  ttftMs: number;
  totalMs: number;
  inputTokens?: number;
  outputTokens?: number;
};

export type AwarenessUser = {
  userId?: string;
  name?: string;
  color?: string;
  avatarSlot?: number;
  isHost?: boolean;
};

/** One turn from ydoc.getArray("messages"). */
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
