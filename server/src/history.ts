// Build model chat turns from the shared messages array. Used by handlers/run.ts.

import { MAX_HISTORY_MESSAGES } from "./constants.js";

/** System prompt for multi-person rooms. Passed to streamText alongside history. */
export const MODEL_SYSTEM =
  "Several people share this chat. Each user message starts with the speaker's name.";

export type ModelChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type HistoryItem = {
  role: string;
  text: string;
  senderName?: string;
};

/**
 * Map shared chat messages into model turns: last N, start on a user turn,
 * merge consecutive same-role messages. Does not re-add the current prompt.
 */
export function buildModelMessages(
  items: ReadonlyArray<HistoryItem>,
  limit: number = MAX_HISTORY_MESSAGES,
): ModelChatMessage[] {
  const mapped: ModelChatMessage[] = items.map((m) => {
    if (m.role === "assistant") {
      return { role: "assistant", content: m.text };
    }
    const name = m.senderName?.trim() || "Someone";
    return { role: "user", content: `${name}: ${m.text}` };
  });

  let slice = mapped.slice(-limit);
  while (slice.length > 0 && slice[0]!.role === "assistant") {
    slice = slice.slice(1);
  }

  const merged: ModelChatMessage[] = [];
  for (const msg of slice) {
    const last = merged[merged.length - 1];
    if (last && last.role === msg.role) {
      last.content = `${last.content}\n${msg.content}`;
    } else {
      merged.push({ role: msg.role, content: msg.content });
    }
  }
  return merged;
}
