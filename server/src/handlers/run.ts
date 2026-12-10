// Handles Run requests and streams Gemini output to the room. Called from index.ts message routing.

import { streamText } from "ai";
import { google } from "@ai-sdk/google";
import { WebSocket } from "ws";
import { broadcastRunEvent, sendRunEvent } from "../protocol.js";
import type { Room } from "../types.js";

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

/** Start a Gemini stream for the room prompt and broadcast events. Used by index.ts. */
export function handleRun(ws: WebSocket, room: Room) {
  // Stream Gemini output for the shared editor prompt
  if (room.run.running) {
    sendRunEvent(ws, { type: "busy" });
    return;
  }
  room.run.running = true;
  const ac = new AbortController();
  room.runAbort = ac;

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
      broadcastRunEvent(room, { type: "start" });

      const result = streamText({
        model: google("gemini-3.8-flash"),
        prompt,
        abortSignal: ac.signal,
      });

      for await (const text of result.textStream) {
        if (ac.signal.aborted) break;
        // Only cancel when nobody is left to receive the stream
        if (!roomHasListeners(room)) {
          ac.abort();
          break;
        }
        room.run.text += text;
        // Broadcast only the new piece; client concatenates
        broadcastRunEvent(room, { type: "chunk", text });
      }

      if (!ac.signal.aborted && roomHasListeners(room)) {
        broadcastRunEvent(room, { type: "end" });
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
