// Handles Run requests and streams Gemini output to the room. Called from index.ts message routing.

import { randomUUID } from "node:crypto";
import { streamText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { WebSocket } from "ws";
import { buildModelMessages, MODEL_SYSTEM } from "../history.js";
import { broadcastRunEvent, sendRunEvent } from "../protocol.js";
import type { ChatMessage, Room, RunOptions, RunStats } from "../types.js";

/** Min gap between runs that use the shared key. */
const RUN_COOLDOWN_MS = 5000;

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
  if (room.settings?.mode === "host-runs" && !room.hosts.has(ws)) {
    sendRunEvent(ws, { type: "not_host" });
    return;
  }

  // Caller's key stays in this local only — never stored on the room
  // shared-key rooms: guests always run on the host's key, hosts may use their own
  const shared = room.settings?.mode === "shared-key";
  const guest = shared && !room.hosts.has(ws);
  const ownKey = guest ? null : options?.apiKey?.trim() || null;
  const apiKey = ownKey ?? (shared ? room.sharedKey : null);
  if (!apiKey) {
    sendRunEvent(ws, { type: shared ? "no_shared_key" : "needs_key" });
    return;
  }

  if (room.run.running) {
    sendRunEvent(ws, { type: "busy" });
    return;
  }

  // Throttle only runs that spend the host's shared key
  const usingSharedKey = shared && !ownKey;
  if (usingSharedKey && Date.now() - room.lastRunAt < RUN_COOLDOWN_MS) {
    sendRunEvent(ws, { type: "cooldown" });
    return;
  }

  room.lastRunAt = Date.now();
  room.run.running = true;
  const ac = new AbortController();
  room.runAbort = ac;
  const startedAt = Date.now();
  const runId = randomUUID();
  const senderId = options?.senderId ?? "";
  const senderName = options?.senderName ?? "";

  void (async () => {
    try {
      // Must match client: ydoc.getText("codemirror") / getArray("messages")
      const ytext = room.ydoc.getText("codemirror");
      const ymessages = room.ydoc.getArray<ChatMessage>("messages");

      // Origin "server" so the update listener does not skip any socket
      // (it only skips when origin === the sending WebSocket).
      let prompt = "";
      room.ydoc.transact(() => {
        prompt = ytext.toString().trim();
        if (!prompt) return;
        ymessages.push([
          {
            id: randomUUID(),
            role: "user",
            text: prompt,
            senderId,
            senderName,
            ts: Date.now(),
          },
        ]);
        ytext.delete(0, ytext.length);
      }, "server");

      if (!prompt) {
        broadcastRunEvent(room, {
          type: "error",
          message: "Prompt is empty",
        });
        return;
      }

      // History already includes the message we just pushed — no await yet
      const modelMessages = buildModelMessages(ymessages.toArray());

      room.run.text = "";
      room.run.stats = null;
      broadcastRunEvent(room, { type: "start", runId });

      const model = createGoogleGenerativeAI({ apiKey })("gemini-3.8-flash");

      // Room cancel + 2 min ceiling so a hung call can't hold the lock forever
      const abortSignal = AbortSignal.any([
        ac.signal,
        AbortSignal.timeout(120_000),
      ]);

      const result = streamText({
        model,
        system: MODEL_SYSTEM,
        messages: modelMessages,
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

      if (abortSignal.aborted || !roomHasListeners(room)) {
        return;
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

      // Persist the AI reply before end so clients can drop the live stream
      room.ydoc.transact(() => {
        ymessages.push([
          {
            id: randomUUID(),
            role: "assistant",
            text: room.run.text,
            senderId: "",
            senderName: "",
            ts: Date.now(),
            stats,
            runId,
          },
        ]);
      }, "server");

      broadcastRunEvent(room, { type: "end", stats });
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
