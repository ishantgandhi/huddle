import { memo, useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import { EditorState } from "@codemirror/state";
import { EditorView, basicSetup } from "codemirror";
import { yCollab } from "y-codemirror.next";
import "./App.css";

const MSG_RUN = 4;
const MSG_RUN_EVENT = 5;

const NAMES = [
  "Ada",
  "Byron",
  "Curie",
  "Dijkstra",
  "Euler",
  "Feynman",
  "Gauss",
  "Hopper",
];

const COLORS = [
  "#e06c75",
  "#e5c07b",
  "#98c379",
  "#56b6c2",
  "#61afef",
  "#c678dd",
  "#d19a66",
  "#56b6c2",
];

type LocalUser = { name: string; color: string };
type PresenceUser = { clientId: number; name: string; color: string };
type ConnStatus = "connected" | "connecting" | "disconnected";
type RunStatus = "idle" | "running" | "done";
type RunStats = {
  ttftMs: number;
  totalMs: number;
  inputTokens?: number;
  outputTokens?: number;
};

/** Turn milliseconds into seconds with one decimal, e.g. 1234 → "1.2s". */
function formatMs(ms: number) {
  return `${(ms / 1000).toFixed(1)}s`;
}

/** One-line summary of run timing/tokens; skips missing token fields. */
function formatRunStats(stats: RunStats) {
  const parts = [`ttft ${formatMs(stats.ttftMs)}`, `total ${formatMs(stats.totalMs)}`];
  if (stats.inputTokens != null) parts.push(`${stats.inputTokens} in`);
  if (stats.outputTokens != null) parts.push(`${stats.outputTokens} out`);
  return parts.join(" · ");
}

function setRoomInUrl(roomId: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("room", roomId);
  window.history.replaceState(null, "", url);
}

function getOrCreateRoomId() {
  const existing = new URLSearchParams(window.location.search)
    .get("room")
    ?.trim();
  if (existing) return existing;

  const roomId = crypto.randomUUID();
  setRoomInUrl(roomId);
  return roomId;
}

function pickLocalUser(): LocalUser {
  const base = NAMES[Math.floor(Math.random() * NAMES.length)]!;
  const name = `${base}-${Math.floor(Math.random() * 90 + 10)}`;
  const color = COLORS[Math.floor(Math.random() * COLORS.length)]!;
  return { name, color };
}

/** Output panel that only auto-scrolls when the user is already at the bottom. */
const RunOutputPanel = memo(function RunOutputPanel({
  runStatus,
  busyNotice,
  runOutput,
  runStats,
}: {
  runStatus: RunStatus;
  busyNotice: string;
  runOutput: string;
  runStats: RunStats | null;
}) {
  const preRef = useRef<HTMLPreElement>(null);
  // True while the user is scrolled to the bottom; skip auto-scroll if they scrolled up
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    const el = preRef.current;
    if (!el || !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [runOutput]);

  /** Remember whether the user is still at the bottom after they scroll. */
  function onScroll() {
    const el = preRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 8;
  }

  return (
    <section className="run-output">
      <p className="run-status">run: {runStatus}</p>
      {busyNotice && <p className="busy-notice">{busyNotice}</p>}
      <pre ref={preRef} onScroll={onScroll}>
        {runOutput || " "}
      </pre>
      {runStats && <p className="run-stats">{formatRunStats(runStats)}</p>}
    </section>
  );
});

function App() {
  const parentRef = useRef<HTMLDivElement>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  // Full streamed text waiting to be painted; flushed at most once per frame
  const outputBufferRef = useRef("");
  // Pending requestAnimationFrame id for a buffered flush
  const rafRef = useRef<number | null>(null);
  const [health, setHealth] = useState<"checking" | "connected" | "offline">(
    "checking",
  );
  const [connStatus, setConnStatus] = useState<ConnStatus>("connecting");
  const [room, setRoom] = useState(getOrCreateRoomId);
  const [localUser] = useState(pickLocalUser);
  const [here, setHere] = useState<PresenceUser[]>([]);
  const [copied, setCopied] = useState(false);
  const [runStatus, setRunStatus] = useState<RunStatus>("idle");
  const [runOutput, setRunOutput] = useState("");
  const [busyNotice, setBusyNotice] = useState("");
  const [runStats, setRunStats] = useState<RunStats | null>(null);
  // API key for this tab only — never written to disk
  const [apiKey, setApiKey] = useState("");
  const [apiKeyDraft, setApiKeyDraft] = useState("");
  const [showApiKeyPanel, setShowApiKeyPanel] = useState(false);

  useEffect(() => {
    fetch("https://localhost:1234/health")
      .then((res) => {
        if (!res.ok) throw new Error("bad response");
        return res.json();
      })
      .then((data) => {
        setHealth(data?.ok === true ? "connected" : "offline");
      })
      .catch(() => setHealth("offline"));
  }, []);

  useEffect(() => {
    const parent = parentRef.current;
    if (!parent) return;

    setConnStatus("connecting");
    setRunStatus("idle");
    setRunOutput("");
    setRunStats(null);
    outputBufferRef.current = "";

    /** Cancel a scheduled paint and drop buffered text. */
    function cancelPendingAndClearBuffer() {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      outputBufferRef.current = "";
    }

    /** Write the buffer into React state right now (cancels any pending rAF). */
    function flushOutputNow() {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setRunOutput(outputBufferRef.current);
    }

    /** Schedule at most one state update per animation frame. */
    function scheduleFlush() {
      if (rafRef.current != null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        setRunOutput(outputBufferRef.current);
      });
    }

    const ydoc = new Y.Doc();
    const ytext = ydoc.getText("codemirror");
    const provider = new WebsocketProvider(
      "wss://localhost:1234",
      room,
      ydoc,
    );
    providerRef.current = provider;

    const onStatus = ({ status }: { status: ConnStatus }) => {
      setConnStatus(status);
    };
    provider.on("status", onStatus);

    // Handle streaming run events from the server
    provider.messageHandlers[MSG_RUN_EVENT] = (_encoder, decoder) => {
      const raw = decoding.readVarString(decoder);
      const event = JSON.parse(raw) as {
        type: string;
        text?: string;
        message?: string;
        running?: boolean;
        stats?: RunStats;
      };

      if (event.type === "start") {
        cancelPendingAndClearBuffer();
        setBusyNotice("");
        setRunStats(null);
        setRunStatus("running");
        setRunOutput("");
        return;
      }
      if (event.type === "chunk" && event.text) {
        // Model chunks are raw text pieces — concatenate as-is
        outputBufferRef.current += event.text;
        scheduleFlush();
        return;
      }
      if (event.type === "snapshot" && event.text != null) {
        cancelPendingAndClearBuffer();
        outputBufferRef.current = event.text;
        setRunOutput(event.text);
        setRunStats(event.stats ?? null);
        if (event.running) setRunStatus("running");
        else if (event.text) setRunStatus("done");
        else setRunStatus("idle");
        return;
      }
      if (event.type === "busy") {
        // Don't touch output or status — live stream keeps going
        setBusyNotice("A run is already in progress.");
        return;
      }
      if (event.type === "needs_key") {
        setBusyNotice("Add your API key to run.");
        setShowApiKeyPanel(true);
        return;
      }
      if (event.type === "end") {
        flushOutputNow();
        setBusyNotice("");
        setRunStatus("done");
        setRunStats(event.stats ?? null);
        return;
      }
      if (event.type === "error") {
        flushOutputNow();
        setBusyNotice("");
        setRunStatus("done");
        const message = event.message ?? "run failed";
        outputBufferRef.current = outputBufferRef.current
          ? `${outputBufferRef.current}\n\nError: ${message}`
          : `Error: ${message}`;
        setRunOutput(outputBufferRef.current);
      }
    };

    provider.awareness.setLocalStateField("user", {
      name: localUser.name,
      color: localUser.color,
    });

    const syncHere = () => {
      const users: PresenceUser[] = [];
      for (const [clientId, state] of provider.awareness.getStates()) {
        const user = state.user as { name?: string; color?: string } | undefined;
        if (user?.name && user?.color) {
          users.push({ clientId, name: user.name, color: user.color });
        }
      }
      setHere(users);
    };

    provider.awareness.on("change", syncHere);
    syncHere();

    const state = EditorState.create({
      doc: ytext.toString(),
      extensions: [basicSetup, yCollab(ytext, provider.awareness)],
    });

    const view = new EditorView({ state, parent });

    return () => {
      cancelPendingAndClearBuffer();
      provider.off("status", onStatus);
      provider.awareness.off("change", syncHere);
      view.destroy();
      provider.destroy();
      ydoc.destroy();
      if (providerRef.current === provider) providerRef.current = null;
    };
  }, [room, localUser]);

  async function copyLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  function newRoom() {
    const roomId = crypto.randomUUID();
    setRoomInUrl(roomId);
    setRoom(roomId); // effect cleanup disconnects the old provider
    setHere([]);
  }

  function run() {
    const ws = providerRef.current?.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_RUN);
    // When a key is set, append { apiKey } after the type byte
    if (apiKey) {
      encoding.writeVarString(encoder, JSON.stringify({ apiKey }));
    }
    ws.send(encoding.toUint8Array(encoder));
  }

  function saveApiKey() {
    setApiKey(apiKeyDraft.trim());
    setShowApiKeyPanel(false);
  }

  function removeApiKey() {
    setApiKey("");
    setApiKeyDraft("");
    setShowApiKeyPanel(false);
  }

  return (
    <main>
      <h1>Huddle</h1>
      <p className="meta">
        <span className={`conn-dot conn-${connStatus}`} title={connStatus} />
        <span>{connStatus}</span>
        {" · "}
        {health === "checking" && "checking server…"}
        {health === "connected" && "server ok"}
        {health === "offline" && "server offline"}
        {" · "}
        room: {room}
        {" · "}
        you: {localUser.name}
      </p>

      <div className="actions">
        <button type="button" onClick={copyLink}>
          {copied ? "Copied" : "Copy link"}
        </button>
        <button type="button" onClick={newRoom}>
          New room
        </button>
        <button
          type="button"
          onClick={() => {
            setApiKeyDraft(apiKey);
            setShowApiKeyPanel((open) => !open);
          }}
        >
          API key
        </button>
        <button
          type="button"
          onClick={run}
          disabled={runStatus === "running" || connStatus !== "connected"}
        >
          {runStatus === "running"
            ? "Running…"
            : apiKey
              ? "Run"
              : "Add key to run"}
        </button>
      </div>

      {apiKey && (
        <p className="api-key-status">
          Using your key (...{apiKey.slice(-4)})
        </p>
      )}

      {showApiKeyPanel && (
        <div className="api-key-panel">
          <input
            type="password"
            value={apiKeyDraft}
            onChange={(e) => setApiKeyDraft(e.target.value)}
            placeholder="Paste API key"
            autoComplete="off"
          />
          <button type="button" onClick={saveApiKey}>
            Save
          </button>
          <button type="button" onClick={removeApiKey}>
            Remove
          </button>
          <p className="api-key-note">
            The key stays in this tab and is only sent to the server for your
            own runs.
          </p>
        </div>
      )}

      <div className="here">
        {here.map((user) => (
          <span
            key={user.clientId}
            className="badge"
            style={{ background: user.color }}
          >
            {user.name}
          </span>
        ))}
      </div>

      <div ref={parentRef} className="editor" />

      <RunOutputPanel
        runStatus={runStatus}
        busyNotice={busyNotice}
        runOutput={runOutput}
        runStats={runStats}
      />
    </main>
  );
}

export default App;
