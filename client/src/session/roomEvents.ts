import * as decoding from "lib0/decoding";
import { MODES, type Mode } from "../protocol";
import type { RoomSettingsState } from "../roomSettings";
import type { RunStats, RunStatus } from "../types";

/** Parse MSG_ROOM_EVENT JSON into settings / shared_key / locked updates. */
export function applyRoomEvent(
  decoder: decoding.Decoder,
  handlers: {
    setSharedKeyActive: (active: boolean) => void;
    setLocked: (locked: boolean) => void;
    setRoomSettings: (settings: RoomSettingsState) => void;
  },
) {
  try {
    const raw = decoding.readVarString(decoder);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return;
    const o = parsed as Record<string, unknown>;

    if (o.type === "shared_key") {
      if (typeof o.active === "boolean") handlers.setSharedKeyActive(o.active);
      return;
    }
    if (o.type === "locked") {
      if (typeof o.locked === "boolean") {
        if (import.meta.env.DEV) console.log("[room locked]", o.locked);
        handlers.setLocked(o.locked);
      }
      return;
    }
    if (o.type !== "settings") return;
    if (typeof o.mode !== "string" || !MODES.includes(o.mode as Mode)) return;
    if (typeof o.isHost !== "boolean") return;
    const next: RoomSettingsState = {
      mode: o.mode as Mode,
      isHost: o.isHost,
    };
    if (import.meta.env.DEV) console.log("[room settings]", next);
    handlers.setRoomSettings(next);
  } catch {
    // Malformed room event — ignore
  }
}

type RunEventHandlers = {
  cancelPendingAndClearBuffer: () => void;
  flushOutputNow: () => void;
  scheduleFlush: () => void;
  outputBufferRef: { current: string };
  setBusyNotice: (text: string) => void;
  setRunStats: (stats: RunStats | null) => void;
  setRunStatus: (status: RunStatus) => void;
  setRunOutput: (text: string) => void;
  setActiveRunId: (id: string | null) => void;
  setShowApiKeyPanel: (open: boolean) => void;
  onToast: (text: string) => void;
};

/** Handle MSG_RUN_EVENT streaming / snapshot / error payloads. */
export function applyRunEvent(decoder: decoding.Decoder, h: RunEventHandlers) {
  const raw = decoding.readVarString(decoder);
  const event = JSON.parse(raw) as {
    type: string;
    text?: string;
    message?: string;
    running?: boolean;
    stats?: RunStats;
    runId?: string;
  };

  if (event.type === "start") {
    h.cancelPendingAndClearBuffer();
    h.setBusyNotice("");
    h.setRunStats(null);
    h.setRunStatus("running");
    h.setRunOutput("");
    h.setActiveRunId(event.runId ?? null);
    return;
  }
  if (event.type === "chunk" && event.text) {
    h.outputBufferRef.current += event.text;
    h.scheduleFlush();
    return;
  }
  if (event.type === "snapshot" && event.text != null) {
    h.cancelPendingAndClearBuffer();
    h.outputBufferRef.current = event.text;
    h.setRunOutput(event.text);
    h.setRunStats(event.stats ?? null);
    if (event.running) h.setRunStatus("running");
    else if (event.text) h.setRunStatus("done");
    else h.setRunStatus("idle");
    return;
  }
  if (event.type === "busy") {
    h.setBusyNotice("A run is already in progress.");
    return;
  }
  if (event.type === "needs_key") {
    h.setBusyNotice("Add your API key to run.");
    h.setShowApiKeyPanel(true);
    return;
  }
  if (event.type === "not_host") {
    h.onToast("Only the host can run in this room");
    return;
  }
  if (event.type === "no_shared_key") {
    h.onToast("The host hasn't shared a key yet");
    return;
  }
  if (event.type === "cooldown") {
    h.onToast("Slow down, try again in a few seconds");
    return;
  }
  if (event.type === "end") {
    h.flushOutputNow();
    h.setBusyNotice("");
    h.setRunStatus("done");
    h.setRunStats(event.stats ?? null);
    return;
  }
  if (event.type === "error") {
    h.flushOutputNow();
    h.setBusyNotice("");
    h.setRunStatus("done");
    h.setActiveRunId(null);
    const message = event.message ?? "run failed";
    h.outputBufferRef.current = h.outputBufferRef.current
      ? `${h.outputBufferRef.current}\n\nError: ${message}`
      : `Error: ${message}`;
    h.setRunOutput(h.outputBufferRef.current);
  }
}
