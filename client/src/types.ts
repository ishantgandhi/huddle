/** Shared client types for presence, connection, and run UI. */

export type PresencePerson = { userId: string; name: string };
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
};
