import { memo, useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import { EditorState } from "@codemirror/state";
import { EditorView, basicSetup } from "codemirror";
import { yCollab } from "y-codemirror.next";
import {
  MOCK_MESSAGES,
  MOCK_PEOPLE,
  MOCK_ROOM_NAME,
  type MockPerson,
  type MockStats,
} from "./mock";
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

function personById(id: string): MockPerson | undefined {
  return MOCK_PEOPLE.find((p) => p.id === id);
}

/** Overlapping avatar circles for the top bar (iMessage-style). */
function AvatarStack({
  people,
  onClick,
}: {
  people: MockPerson[];
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="avatar-stack"
      onClick={onClick}
      aria-label="Show people in room"
    >
      {people.map((person) => (
        <span
          key={person.id}
          className="avatar"
          style={{ background: person.color }}
          title={person.name}
        />
      ))}
    </button>
  );
}

/** Muted chips under an AI reply; skips missing token fields. */
function StatsChips({ stats }: { stats: RunStats | MockStats }) {
  return (
    <div className="stats-row">
      <span className="stat-chip">first {formatMs(stats.ttftMs)}</span>
      <span className="stat-chip">total {formatMs(stats.totalMs)}</span>
      {stats.inputTokens != null && (
        <span className="stat-chip">{stats.inputTokens} in</span>
      )}
      {stats.outputTokens != null && (
        <span className="stat-chip">{stats.outputTokens} out</span>
      )}
    </div>
  );
}

/** Chat transcript: mock history plus the live streaming reply. */
const ChatTranscript = memo(function ChatTranscript({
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
  const scrollRef = useRef<HTMLDivElement>(null);
  // True while the user is scrolled to the bottom; skip auto-scroll if they scrolled up
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [runOutput, runStatus]);

  /** Remember whether the user is still at the bottom after they scroll. */
  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 8;
  }

  const showLiveReply = runStatus === "running" || Boolean(runOutput);

  return (
    <div className="chat-scroll" ref={scrollRef} onScroll={onScroll}>
      <div className="chat-column">
        {MOCK_MESSAGES.map((msg) => {
          if (msg.role === "user") {
            const person = personById(msg.personId);
            return (
              <div key={msg.id} className="msg-user">
                <div className="msg-user-bubble">{msg.text}</div>
                <span
                  className="avatar avatar-sm"
                  style={{ background: person?.color ?? "#9ca3af" }}
                  title={person?.name}
                />
              </div>
            );
          }
          return (
            <div key={msg.id} className="msg-assistant">
              <pre className="msg-assistant-body">{msg.text}</pre>
              {msg.stats && <StatsChips stats={msg.stats} />}
            </div>
          );
        })}

        {showLiveReply && (
          <div className="msg-assistant">
            <pre className="msg-assistant-body">{runOutput}</pre>
            {runStats && <StatsChips stats={runStats} />}
          </div>
        )}

        {busyNotice && <p className="busy-notice">{busyNotice}</p>}
      </div>
    </div>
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
  const [peopleOpen, setPeopleOpen] = useState(false);
  const roomName = MOCK_ROOM_NAME;
  // Mock roster for the chat chrome; local user tagged so the panel can show "(you)"
  const people: MockPerson[] = [
    { id: "local", name: localUser.name, color: localUser.color },
    ...MOCK_PEOPLE,
  ];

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
    if (!peopleOpen) return;
    /** Close the people panel on Escape. */
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setPeopleOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [peopleOpen]);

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
    <div className="app">
      <header className="topbar">
        <h1 className="logo">Huddle</h1>
        <p className="room-name" title={room}>
          {roomName}
        </p>
        <div className="topbar-right">
          <span
            className={`conn-dot conn-${connStatus}`}
            title={`${connStatus} · server ${health}${here.length ? ` · ${here.length} here` : ""}`}
          />
          <AvatarStack
            people={people}
            onClick={() => setPeopleOpen(true)}
          />
        </div>
      </header>

      <ChatTranscript
        runStatus={runStatus}
        busyNotice={busyNotice}
        runOutput={runOutput}
        runStats={runStats}
      />

      <div className="composer-dock">
        <div className="composer-inner">
          <div className="presence-row" aria-hidden="true">
            {people.map((person) => (
              <span
                key={person.id}
                className="avatar avatar-sm"
                style={{ background: person.color }}
                title={person.name}
              />
            ))}
          </div>

          <div className="composer">
            <div ref={parentRef} className="composer-editor" />
            <div className="composer-actions">
              <button
                type="button"
                className="btn-api-key"
                onClick={() => {
                  setApiKeyDraft(apiKey);
                  setShowApiKeyPanel((open) => !open);
                }}
              >
                API key
              </button>
              <button
                type="button"
                className="btn-send"
                onClick={run}
                disabled={
                  runStatus === "running" || connStatus !== "connected"
                }
                aria-label={
                  runStatus === "running"
                    ? "Running"
                    : apiKey
                      ? "Run"
                      : "Add key to run"
                }
                title={
                  runStatus === "running"
                    ? "Running…"
                    : apiKey
                      ? "Run"
                      : "Add key to run"
                }
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M5 12h12M13 6l6 6-6 6"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>

          {apiKey && !showApiKeyPanel && (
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
                The key stays in this tab and is only sent to the server for
                your own runs.
              </p>
            </div>
          )}
        </div>
      </div>

      {peopleOpen && (
        <>
          <button
            type="button"
            className="panel-backdrop"
            aria-label="Close people panel"
            onClick={() => setPeopleOpen(false)}
          />
          <aside className="people-panel" role="dialog" aria-label="People">
            <div className="people-panel-header">
              <h2>People</h2>
              <button
                type="button"
                className="panel-close"
                aria-label="Close"
                onClick={() => setPeopleOpen(false)}
              >
                ×
              </button>
            </div>
            <ul className="people-list">
              {people.map((person) => (
                <li key={person.id}>
                  <span
                    className="avatar avatar-lg"
                    style={{ background: person.color }}
                  />
                  <span className="name">
                    {person.name}
                    {person.id === "local" && (
                      <span className="you"> (you)</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <div className="panel-footer">
              <button type="button" onClick={copyLink}>
                {copied ? "Copied" : "Copy link"}
              </button>
              <button type="button" onClick={newRoom}>
                New room
              </button>
            </div>
          </aside>
        </>
      )}
    </div>
  );
}

export default App;
