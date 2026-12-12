import { memo, useEffect, useRef, useState, type FormEvent } from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import { EditorState } from "@codemirror/state";
import { EditorView, basicSetup } from "codemirror";
import { yCollab } from "y-codemirror.next";
import { Avatar, getAvatarColor } from "./avatar";
import {
  loadIdentity,
  normalizeName,
  randomFriendlyName,
  saveName,
  MAX_NAME_LENGTH,
} from "./identity";
import { MOCK_MESSAGES, MOCK_PEOPLE, type MockStats } from "./mock";
import "./App.css";

const MSG_RUN = 4;
const MSG_RUN_EVENT = 5;

type PresencePerson = { userId: string; name: string };
type ConnStatus = "connected" | "connecting" | "disconnected";
type RunStatus = "idle" | "running" | "done";
type RunStats = {
  ttftMs: number;
  totalMs: number;
  inputTokens?: number;
  outputTokens?: number;
};

type AwarenessUser = {
  userId?: string;
  name?: string;
  color?: string;
};

/** Turn milliseconds into seconds with one decimal, e.g. 1234 → "1.2s". */
function formatMs(ms: number) {
  return `${(ms / 1000).toFixed(1)}s`;
}

const DEFAULT_ROOM_NAME = "Untitled huddle";
const MAX_ROOM_NAME_LENGTH = 40;

function setRoomInUrl(roomId: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("room", roomId);
  window.history.replaceState(null, "", url);
}

function clearRoomFromUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete("room");
  window.history.replaceState(null, "", url);
}

/** Room id from ?room=, or null when creating a new huddle. */
function getRoomFromUrl(): string | null {
  return (
    new URLSearchParams(window.location.search).get("room")?.trim() || null
  );
}

/** Trim, cap at 40, empty → "Untitled huddle". */
function normalizeRoomName(raw: string): string {
  return raw.trim().slice(0, MAX_ROOM_NAME_LENGTH) || DEFAULT_ROOM_NAME;
}

/** Dedupe awareness entries by userId (two tabs → one person). */
function peopleFromAwareness(
  states: Map<number, Record<string, unknown>>,
): PresencePerson[] {
  const byId = new Map<string, PresencePerson>();
  for (const state of states.values()) {
    const user = state.user as AwarenessUser | undefined;
    if (!user?.userId || !user.name) continue;
    if (!byId.has(user.userId)) {
      byId.set(user.userId, { userId: user.userId, name: user.name });
    }
  }
  return Array.from(byId.values());
}

/** Overlapping avatars for the top bar (iMessage-style). */
function AvatarStack({
  people,
  onClick,
}: {
  people: PresencePerson[];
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
        <Avatar
          key={person.userId}
          seed={person.userId}
          size={28}
          title={person.name}
          className="avatar-stack-item"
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
            const person = MOCK_PEOPLE.find((p) => p.id === msg.personId);
            return (
              <div key={msg.id} className="msg-user">
                <div className="msg-user-bubble">{msg.text}</div>
                <Avatar
                  seed={msg.personId}
                  size={22}
                  title={person?.name}
                  className="msg-avatar"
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

/** Gate before connecting: name only for invites; name + room title when creating. */
function JoinModal({
  userId,
  createMode,
  initialName,
  onJoin,
}: {
  userId: string;
  createMode: boolean;
  initialName: string | null;
  onJoin: (name: string, roomTitle?: string) => void;
}) {
  const [draft, setDraft] = useState(
    () => initialName ?? randomFriendlyName(),
  );
  const fallbackRef = useRef(draft);
  const [roomDraft, setRoomDraft] = useState(DEFAULT_ROOM_NAME);

  /** Save identity (and optional room title) then enter. */
  function submit(e?: FormEvent) {
    e?.preventDefault();
    const nextName = normalizeName(draft, fallbackRef.current);
    if (createMode) {
      onJoin(nextName, normalizeRoomName(roomDraft));
      return;
    }
    onJoin(nextName);
  }

  return (
    <div className="join-overlay">
      <form className="join-modal" onSubmit={submit}>
        <Avatar seed={userId} size={64} title="Your avatar" />
        <h2>What should we call you?</h2>
        <input
          autoFocus
          value={draft}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Your name"
          aria-label="Display name"
        />
        {createMode && (
          <label className="join-field">
            <span>Room name</span>
            <input
              value={roomDraft}
              maxLength={MAX_ROOM_NAME_LENGTH}
              onChange={(e) => setRoomDraft(e.target.value)}
              placeholder={DEFAULT_ROOM_NAME}
              aria-label="Room name"
            />
          </label>
        )}
        <button type="submit">{createMode ? "Create" : "Join"}</button>
      </form>
    </div>
  );
}

function App() {
  const parentRef = useRef<HTMLDivElement>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  const metaRef = useRef<Y.Map<unknown> | null>(null);
  // Room title chosen at create time; applied on first sync if meta is empty
  const pendingRoomNameRef = useRef<string | null>(null);
  // Full streamed text waiting to be painted; flushed at most once per frame
  const outputBufferRef = useRef("");
  // Pending requestAnimationFrame id for a buffered flush
  const rafRef = useRef<number | null>(null);
  const [health, setHealth] = useState<"checking" | "connected" | "offline">(
    "checking",
  );
  const [connStatus, setConnStatus] = useState<ConnStatus>("connecting");
  const [room, setRoom] = useState<string | null>(getRoomFromUrl);
  const [userId] = useState(() => loadIdentity().userId);
  const [name, setName] = useState(() => loadIdentity().name);
  const [people, setPeople] = useState<PresencePerson[]>([]);
  const [copied, setCopied] = useState(false);
  const [inviteToast, setInviteToast] = useState(false);
  const [runStatus, setRunStatus] = useState<RunStatus>("idle");
  const [runOutput, setRunOutput] = useState("");
  const [busyNotice, setBusyNotice] = useState("");
  const [runStats, setRunStats] = useState<RunStats | null>(null);
  // API key for this tab only — never written to disk
  const [apiKey, setApiKey] = useState("");
  const [apiKeyDraft, setApiKeyDraft] = useState("");
  const [showApiKeyPanel, setShowApiKeyPanel] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState<string | null>(null);
  // Shared via ydoc.getMap("meta"); null until sync / first set
  const [roomName, setRoomName] = useState<string | null>(null);
  const [editingRoomName, setEditingRoomName] = useState(false);
  const [roomNameDraft, setRoomNameDraft] = useState("");
  const skipRoomNameBlurRef = useRef(false);
  const needsGate = !name || room === null;
  const ready = Boolean(name) && room !== null;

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
    /** Close the people panel on Escape (unless renaming). */
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && renameDraft === null) setPeopleOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [peopleOpen, renameDraft]);

  // Publish name changes to peers without reconnecting
  useEffect(() => {
    if (!name || !providerRef.current) return;
    providerRef.current.awareness.setLocalStateField("user", {
      userId,
      name,
      color: getAvatarColor(userId),
    });
  }, [name, userId]);

  useEffect(() => {
    if (!ready || !name || !room) return;
    const parent = parentRef.current;
    if (!parent) return;

    setConnStatus("connecting");
    setRunStatus("idle");
    setRunOutput("");
    setRunStats(null);
    setRoomName(null);
    setEditingRoomName(false);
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
    // Shared room metadata; persists via existing doc sync
    const ymeta = ydoc.getMap<unknown>("meta");
    metaRef.current = ymeta;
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

    /** Mirror meta.roomName into React; UI falls back to "Untitled huddle". */
    const onMeta = () => {
      const value = ymeta.get("roomName");
      setRoomName(typeof value === "string" ? value : null);
    };
    ymeta.observe(onMeta);
    onMeta();

    // Only seed after first sync, and only if still empty (create title or default)
    const onSync = (synced: boolean) => {
      if (!synced) return;
      if (!ymeta.get("roomName")) {
        const seed = pendingRoomNameRef.current ?? DEFAULT_ROOM_NAME;
        pendingRoomNameRef.current = null;
        ymeta.set("roomName", seed);
      } else {
        pendingRoomNameRef.current = null;
      }
    };
    provider.on("sync", onSync);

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

    // userId + name in awareness; color for remote cursors from the avatar palette
    provider.awareness.setLocalStateField("user", {
      userId,
      name,
      color: getAvatarColor(userId),
    });

    const syncHere = () => {
      setPeople(peopleFromAwareness(provider.awareness.getStates()));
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
      provider.off("sync", onSync);
      ymeta.unobserve(onMeta);
      provider.awareness.off("change", syncHere);
      view.destroy();
      provider.destroy();
      ydoc.destroy();
      if (metaRef.current === ymeta) metaRef.current = null;
      if (providerRef.current === provider) providerRef.current = null;
    };
  }, [room, userId, ready]); // renames use the awareness effect, not a reconnect

  /** Persist display name; when creating, allocate room id and stash title for sync. */
  function handleJoin(nextName: string, roomTitle?: string) {
    saveName(nextName);
    setName(nextName);
    if (room === null) {
      const roomId = crypto.randomUUID();
      pendingRoomNameRef.current = roomTitle ?? DEFAULT_ROOM_NAME;
      setRoomInUrl(roomId);
      setRoom(roomId);
    }
  }

  /** Commit an inline rename from the people panel. */
  function commitRename() {
    if (renameDraft === null || !name) return;
    const fallback = name;
    const next = normalizeName(renameDraft, fallback);
    saveName(next);
    setName(next);
    setRenameDraft(null);
  }

  /** Start editing the shared room title in the header. */
  function startRoomNameEdit() {
    setRoomNameDraft(roomName || DEFAULT_ROOM_NAME);
    setEditingRoomName(true);
  }

  /** Write the header draft into meta.roomName. */
  function commitRoomNameEdit() {
    if (!editingRoomName) return;
    const next = normalizeRoomName(roomNameDraft);
    metaRef.current?.set("roomName", next);
    setEditingRoomName(false);
  }

  /** Cancel header edit without writing (Escape); ignore the following blur. */
  function cancelRoomNameEdit() {
    skipRoomNameBlurRef.current = true;
    setEditingRoomName(false);
  }

  async function copyLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  /** Share or copy an invite line; toast for 2s. */
  async function invite() {
    const label = roomName || DEFAULT_ROOM_NAME;
    const text = `Join "${label}" on Huddle: ${window.location.href}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: "Huddle",
          text,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(text);
      }
      setInviteToast(true);
      window.setTimeout(() => setInviteToast(false), 2000);
    } catch {
      // User canceled share — no toast
    }
  }

  function newRoom() {
    clearRoomFromUrl();
    pendingRoomNameRef.current = null;
    setRoom(null); // effect cleanup disconnects; create modal asks for a title
    setPeople([]);
    setRoomName(null);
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

  if (needsGate) {
    return (
      <div className="app">
        <JoinModal
          userId={userId}
          createMode={room === null}
          initialName={name}
          onJoin={handleJoin}
        />
      </div>
    );
  }

  const displayRoomName = roomName || DEFAULT_ROOM_NAME;

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="logo">Huddle</h1>
        {editingRoomName ? (
          <input
            className="room-name-input"
            autoFocus
            value={roomNameDraft}
            maxLength={MAX_ROOM_NAME_LENGTH}
            aria-label="Room name"
            onChange={(e) => setRoomNameDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitRoomNameEdit();
              }
              if (e.key === "Escape") {
                e.preventDefault();
                cancelRoomNameEdit();
              }
            }}
            onBlur={() => {
              if (skipRoomNameBlurRef.current) {
                skipRoomNameBlurRef.current = false;
                return;
              }
              commitRoomNameEdit();
            }}
          />
        ) : (
          <button
            type="button"
            className="room-name"
            title={room ?? undefined}
            onClick={startRoomNameEdit}
          >
            <span className="room-name-text">{displayRoomName}</span>
            <span className="room-name-edit" aria-hidden="true">
              ✎
            </span>
          </button>
        )}
        <div className="topbar-right">
          <span
            className={`conn-dot conn-${connStatus}`}
            title={`${connStatus} · server ${health}${people.length ? ` · ${people.length} here` : ""}`}
          />
          <button type="button" className="btn-invite" onClick={invite}>
            Invite
          </button>
          <AvatarStack
            people={people}
            onClick={() => setPeopleOpen(true)}
          />
        </div>
      </header>

      {inviteToast && <div className="toast">Invite copied</div>}

      <ChatTranscript
        runStatus={runStatus}
        busyNotice={busyNotice}
        runOutput={runOutput}
        runStats={runStats}
      />

      <div className="composer-dock">
        <div className="composer-inner">
          <div className="presence-row" aria-hidden={people.length === 0}>
            {people.map((person) => (
              <Avatar
                key={person.userId}
                seed={person.userId}
                size={22}
                title={person.name}
                className="presence-avatar"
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
            onClick={() => {
              setRenameDraft(null);
              setPeopleOpen(false);
            }}
          />
          <aside className="people-panel" role="dialog" aria-label="People">
            <div className="people-panel-header">
              <h2>People</h2>
              <button
                type="button"
                className="panel-close"
                aria-label="Close"
                onClick={() => {
                  setRenameDraft(null);
                  setPeopleOpen(false);
                }}
              >
                ×
              </button>
            </div>
            <ul className="people-list">
              {people.map((person) => {
                const isYou = person.userId === userId;
                const editing = isYou && renameDraft !== null;
                return (
                  <li key={person.userId}>
                    <Avatar
                      seed={person.userId}
                      size={32}
                      title={person.name}
                    />
                    {editing ? (
                      <input
                        className="rename-input"
                        autoFocus
                        value={renameDraft}
                        maxLength={MAX_NAME_LENGTH}
                        aria-label="Rename yourself"
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            commitRename();
                          }
                          if (e.key === "Escape") {
                            e.preventDefault();
                            setRenameDraft(null);
                          }
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        className={isYou ? "name name-btn" : "name name-static"}
                        onClick={
                          isYou
                            ? () => setRenameDraft(person.name)
                            : undefined
                        }
                        disabled={!isYou}
                      >
                        {person.name}
                        {isYou && <span className="you"> (you)</span>}
                      </button>
                    )}
                  </li>
                );
              })}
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
