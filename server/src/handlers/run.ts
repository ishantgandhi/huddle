// Handles Run requests and streams Gemini output to the room. Called from index.ts message routing.

import { streamText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { WebSocket } from "ws";
import { broadcastRunEvent, sendRunEvent } from "../protocol.js";
import type { Room, RunOptions, RunStats } from "../types.js";

/** Cancel the room's in-flight model call. Used when the room empties. */
export function stopRoomRun(room: Room) {
  room.runAbort?.abort();
  room.runAbort = null;
}

/** True if at least one socket in the room is still open. Used while streaming. */
export function roomHasListeners(room: Room) {
  for (const socket of room.sockets) {
    if (socket.readyState === WebSocket.OPEN) return true;
  }
  return false;
}

/** Pull input/output token counts from SDK usage (new or old field names). */
function tokensFromUsage(usage: unknown): Pick<
  RunStats,
  "inputTokens" | "outputTokens"
> {
  if (!usage || typeof usage !== "object") return {};
  const u = usage as Record<string, unknown>;
  const input =
    typeof u.inputTokens === "number"
      ? u.inputTokens
      : typeof u.promptTokens === "number"
        ? u.promptTokens
        : undefined;
  const output =
    typeof u.outputTokens === "number"
      ? u.outputTokens
      : typeof u.completionTokens === "number"
        ? u.completionTokens
        : undefined;
  return {
    ...(input !== undefined ? { inputTokens: input } : {}),
    ...(output !== undefined ? { outputTokens: output } : {}),
  };
}

/** Start a Gemini stream for the room prompt and broadcast events. Used by index.ts. */
export function handleRun(
  ws: WebSocket,
  room: Room,
  options: RunOptions | null,
) {
  // Stream Gemini output for the shared editor prompt
  if (room.run.running) {
    sendRunEvent(ws, { type: "busy" });
    return;
  }

  // Caller's key stays in this local only — never stored on the room
  const apiKey = options?.apiKey?.trim() || null;
  if (!apiKey) {
    sendRunEvent(ws, { type: "needs_key" });
    return;
  }

  room.run.running = true;
  const ac = new AbortController();
  room.runAbort = ac;
  const startedAt = Date.now();

  void (async () => {
    try {
      // Must match client: ydoc.getText("codemirror")
      const prompt = room.ydoc.getText("codemirror").toString().trim();
      if (!prompt) {
        broadcastRunEvent(room, {
          type: "error",
          message: "Prompt is empty",
        });
        return;
      }

      room.run.text = "";
      room.run.stats = null;
      broadcastRunEvent(room, { type: "start" });

      const model = createGoogleGenerativeAI({ apiKey })("gemini-3.8-flash");

      // Room cancel + 2 min ceiling so a hung call can't hold the lock forever
      const abortSignal = AbortSignal.any([
        ac.signal,
        AbortSignal.timeout(120_000),
      ]);

      const result = streamText({
        model,
        prompt,
        abortSignal,
        // Some provider errors never throw into the for-await loop
        onError: ({ error }) => {
          if (ac.signal.aborted) return;
          const message =
            error instanceof Error ? error.message : "run failed";
          broadcastRunEvent(room, { type: "error", message });
        },
      });

      let sawFirstChunk = false;
      let firstChunkAt: number | null = null;

      for await (const text of result.textStream) {
        if (abortSignal.aborted) break;
        // Only cancel when nobody is left to receive the stream
        if (!roomHasListeners(room)) {
          ac.abort();
          break;
        }
        if (!sawFirstChunk) {
          sawFirstChunk = true;
          firstChunkAt = Date.now();
        }
        room.run.text += text;
        // Broadcast only the new piece; client concatenates
        broadcastRunEvent(room, { type: "chunk", text });
      }

      const totalMs = Date.now() - startedAt;
      const ttftMs =
        firstChunkAt != null ? firstChunkAt - startedAt : totalMs;

      let usage: unknown;
      try {
        usage = await result.usage;
      } catch {
        usage = null;
      }

      const stats: RunStats = {
        ttftMs,
        totalMs,
        ...tokensFromUsage(usage),
      };
      room.run.stats = stats;

      if (!abortSignal.aborted && roomHasListeners(room)) {
        broadcastRunEvent(room, { type: "end", stats });
      }
    } catch (err) {
      if (ac.signal.aborted) return;
      const message = err instanceof Error ? err.message : "run failed";
      broadcastRunEvent(room, { type: "error", message });
    } finally {
      room.run.running = false;
      if (room.runAbort === ac) room.runAbort = null;
    }
  })();
}
