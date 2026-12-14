import type { ChatMessage, RunStats } from "./types";

/** Coerce a Y.Array entry into a ChatMessage, or null if unusable. */
export function parseChatMessage(raw: unknown): ChatMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || typeof o.text !== "string") return null;
  if (o.role !== "user" && o.role !== "assistant") return null;

  const stats =
    o.stats && typeof o.stats === "object"
      ? (o.stats as RunStats)
      : undefined;

  return {
    id: o.id,
    role: o.role,
    text: o.text,
    senderId: typeof o.senderId === "string" ? o.senderId : "",
    senderName: typeof o.senderName === "string" ? o.senderName : "",
    ts: typeof o.ts === "number" ? o.ts : 0,
    ...(stats ? { stats } : {}),
    ...(typeof o.runId === "string" ? { runId: o.runId } : {}),
  };
}
