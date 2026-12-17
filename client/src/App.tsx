import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import { EditorState } from "@codemirror/state";
import { EditorView, basicSetup } from "codemirror";
import { yCollab } from "y-codemirror.next";
import { getAvatarColor, pickFreeAvatarSlot } from "./avatar";
import { peopleFromAwareness, takenAvatarSlots } from "./awarenessPeople";
import { parseChatMessage } from "./chatMessages";
import { ChatTranscript } from "./components/ChatTranscript";
import { Composer } from "./components/Composer";
import { HomeScreen } from "./components/HomeScreen";
import { JoinModal } from "./components/JoinModal";
import { PeoplePanel } from "./components/PeoplePanel";
import { TopBar } from "./components/TopBar";
import { SERVER_URL, WS_URL } from "./config";
import { generateHostToken, loadHostToken, saveHostToken } from "./hostToken";
import { loadIdentity, normalizeName, saveName } from "./identity";
import {
  MODES,
  MSG_HELLO,
  MSG_ROOM_EVENT,
  MSG_RUN,
  MSG_RUN_EVENT,
  MSG_SHARE_KEY,
  type Mode,
} from "./protocol";
import {
  clearRoomFromUrl,
  DEFAULT_ROOM_NAME,
  getRoomFromUrl,
  normalizeRoomName,
  setRoomInUrl,
} from "./roomUrl";
import {
  DEFAULT_ROOM_SETTINGS,
  RoomSettingsProvider,
  type RoomSettingsState,
} from "./roomSettings";
import type {
  ChatMessage,
  ConnStatus,
  PresencePerson,
  RunStats,
  RunStatus,
} from "./types";
import "./App.css";

function App() {
  const parentRef = useRef<HTMLDivElement>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  const metaRef = useRef<Y.Map<unknown> | null>(null);
  // Room title chosen at create time; applied on first sync if meta is empty
  const pendingRoomNameRef = useRef<string | null>(null);
  // Include mode in hello only for the create claim; cleared after first send
  const claimModeRef = useRef<Mode | null>(null);
  // Full streamed text waiting to be painted; flushed at most once per frame
  const outputBufferRef = useRef("");
  // Pending requestAnimationFrame id for a buffered flush
  const rafRef = useRef<number | null>(null);
  const skipRoomNameBlurRef = useRef(false);
  // Stable unique seat in the current room (color + shape); reset on new room
  const avatarSlotRef = useRef<number | null>(null);
  const [health, setHealth] = useState<"checking" | "connected" | "offline">(
    "checking",
  );
  const [connStatus, setConnStatus] = useState<ConnStatus>("connecting");
  const [room, setRoom] = useState<string | null>(getRoomFromUrl);
  const [userId] = useState(() => loadIdentity().userId);
  const [name, setName] = useState(() => loadIdentity().name);
  const [people, setPeople] = useState<PresencePerson[]>([]);
  const [copied, setCopied] = useState(false);
  const [inviteToast, setInviteToast] = useState(""); // toast text, "" = hidden
  const [runStatus, setRunStatus] = useState<RunStatus>("idle");
  const [runOutput, setRunOutput] = useState("");
  const [busyNotice, setBusyNotice] = useState("");
  const [runStats, setRunStats] = useState<RunStats | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [promptEmpty, setPromptEmpty] = useState(true);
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
  // Home → create modal; invite links skip home and go straight to join
  const [creating, setCreating] = useState(false);
  const [roomSettings, setRoomSettings] = useState<RoomSettingsState>(
    DEFAULT_ROOM_SETTINGS,
  );
  // Server says the host shared a key (the key itself never reaches clients)
  const [sharedKeyActive, setSharedKeyActive] = useState(false);
  const needsGate = !name || room === null;
  const showHome = room === null && !creating;
  const showJoin = needsGate && !showHome;
  const ready = Boolean(name) && room !== null;

  useEffect(() => {
    fetch(`${SERVER_URL}/health`)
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

  // Publish name / avatar seat to peers without reconnecting
  useEffect(() => {
    if (!name || !providerRef.current) return;
    const awareness = providerRef.current.awareness;
    const taken = takenAvatarSlots(awareness.getStates(), userId);
    let slot = avatarSlotRef.current;
    if (slot == null || taken.has(slot)) {
      slot = pickFreeAvatarSlot(userId, taken);
      avatarSlotRef.current = slot;
    }
    awareness.setLocalStateField("user", {
      userId,
      name,
      avatarSlot: slot,
      color: getAvatarColor(userId, slot),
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
    setActiveRunId(null);
    setMessages([]);
    setPromptEmpty(true);
    setRoomName(null);
    setEditingRoomName(false);
    setRoomSettings(DEFAULT_ROOM_SETTINGS);
    setSharedKeyActive(false);
    avatarSlotRef.current = null;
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
    const ymessages = ydoc.getArray<unknown>("messages");
    // Shared room metadata; persists via existing doc sync
    const ymeta = ydoc.getMap<unknown>("meta");
    metaRef.current = ymeta;

    /** Mirror the shared messages array into React state. */
    const syncMessages = () => {
      const next: ChatMessage[] = [];
      for (const item of ymessages.toArray()) {
        const msg = parseChatMessage(item);
        if (msg) next.push(msg);
      }
      setMessages(next);
    };
    ymessages.observe(syncMessages);
    syncMessages();

    /** Drive send-button disabled state from the shared editor text. */
    const syncPromptEmpty = () => {
      setPromptEmpty(ytext.toString().trim().length === 0);
    };
    ytext.observe(syncPromptEmpty);
    syncPromptEmpty();

    const provider = new WebsocketProvider(WS_URL, room, ydoc, {
      params: { userId },
    });
    providerRef.current = provider;

    const onStatus = ({ status }: { status: ConnStatus }) => {
      setConnStatus(status);
      if (status !== "connected") return;
      const ws = provider.ws;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;

      const hostToken = loadHostToken(room);
      const payload: { hostToken?: string; mode?: Mode } = {};
      if (hostToken) payload.hostToken = hostToken;
      if (claimModeRef.current) {
        payload.mode = claimModeRef.current;
        claimModeRef.current = null;
      }

      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_HELLO);
      encoding.writeVarString(
        encoder,
        JSON.stringify(hostToken ? payload : {}),
      );
      ws.send(encoding.toUint8Array(encoder));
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

    // Host/settings reply from the server (never log the token)
    provider.messageHandlers[MSG_ROOM_EVENT] = (_encoder, decoder) => {
      try {
        const raw = decoding.readVarString(decoder);
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return;
        const o = parsed as Record<string, unknown>;
        if (o.type === "shared_key") {
          if (typeof o.active === "boolean") setSharedKeyActive(o.active);
          return;
        }
        if (o.type !== "settings") return;
        if (typeof o.mode !== "string" || !MODES.includes(o.mode as Mode)) {
          return;
        }
        if (typeof o.isHost !== "boolean") return;
        const next: RoomSettingsState = {
          mode: o.mode as Mode,
          isHost: o.isHost,
        };
        if (import.meta.env.DEV) {
          console.log("[room settings]", next);
        }
        setRoomSettings(next);
      } catch {
        // Malformed room event — ignore
      }
    };

    // Handle streaming run events from the server
    provider.messageHandlers[MSG_RUN_EVENT] = (_encoder, decoder) => {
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
        cancelPendingAndClearBuffer();
        setBusyNotice("");
        setRunStats(null);
        setRunStatus("running");
        setRunOutput("");
        setActiveRunId(event.runId ?? null);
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
      if (event.type === "not_host") {
        // Toast only: leave run status, prompt, and chat untouched
        setInviteToast("Only the host can run in this room");
        window.setTimeout(() => setInviteToast(""), 2000);
        return;
      }
      if (event.type === "no_shared_key") {
        showToast("The host hasn't shared a key yet");
        return;
      }
      if (event.type === "cooldown") {
        showToast("Slow down, try again in a few seconds");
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
        setActiveRunId(null);
        const message = event.message ?? "run failed";
        outputBufferRef.current = outputBufferRef.current
          ? `${outputBufferRef.current}\n\nError: ${message}`
          : `Error: ${message}`;
        setRunOutput(outputBufferRef.current);
      }
    };

    /** Claim a free avatar seat; republish only when something actually changes. */
    function publishLocalUser() {
      const taken = takenAvatarSlots(provider.awareness.getStates(), userId);
      let slot = avatarSlotRef.current;
      if (slot == null || taken.has(slot)) {
        slot = pickFreeAvatarSlot(userId, taken);
        avatarSlotRef.current = slot;
      }
      const color = getAvatarColor(userId, slot);
      const current = provider.awareness.getLocalState()?.user as
        | { userId?: string; name?: string; avatarSlot?: number; color?: string }
        | undefined;
      if (
        current?.userId === userId &&
        current.name === name &&
        current.avatarSlot === slot &&
        current.color === color
      ) {
        return;
      }
      provider.awareness.setLocalStateField("user", {
        userId,
        name,
        avatarSlot: slot,
        color,
      });
    }

    publishLocalUser();

    const syncHere = () => {
      publishLocalUser();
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
      delete provider.messageHandlers[MSG_ROOM_EVENT];
      ymeta.unobserve(onMeta);
      ymessages.unobserve(syncMessages);
      ytext.unobserve(syncPromptEmpty);
      provider.awareness.off("change", syncHere);
      view.destroy();
      provider.destroy();
      ydoc.destroy();
      if (metaRef.current === ymeta) metaRef.current = null;
      if (providerRef.current === provider) providerRef.current = null;
    };
  }, [room, userId, ready]); // renames use the awareness effect, not a reconnect

  /** Persist display name; when creating, allocate room id and stash title for sync. */
  function handleJoin(nextName: string, roomTitle?: string, mode?: Mode) {
    saveName(nextName);
    setName(nextName);
    if (room === null) {
      const roomId = crypto.randomUUID();
      const token = generateHostToken();
      saveHostToken(roomId, token);
      claimModeRef.current = mode ?? null;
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
    try {
      await navigator.clipboard.writeText(window.location.href);
      setInviteToast("Invite copied");
      window.setTimeout(() => setInviteToast(""), 2000);
    } catch {
      // Clipboard permission denied — no toast
    }
  }

  /** Show the shared top-bar toast for 2s. */
  function showToast(text: string) {
    setInviteToast(text);
    window.setTimeout(() => setInviteToast(""), 2000);
  }

  /** Host only: send the key to the server (null stops sharing). Never stored on disk. */
  function shareKey(key: string | null) {
    const ws = providerRef.current?.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_SHARE_KEY);
    encoding.writeVarString(encoder, JSON.stringify({ apiKey: key }));
    ws.send(encoding.toUint8Array(encoder));
  }

  function newRoom() {
    clearRoomFromUrl();
    pendingRoomNameRef.current = null;
    setCreating(false);
    setRoom(null); // effect cleanup disconnects; home screen shows next
    setPeople([]);
    setRoomName(null);
  }

  function run() {
    const ws = providerRef.current?.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_RUN);
    // Payload after the type byte: sender identity + optional apiKey
    encoding.writeVarString(
      encoder,
      JSON.stringify({
        apiKey: apiKey || undefined,
        senderId: userId,
        senderName: name,
      }),
    );
    // Server clears the shared editor text; do not clear locally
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

  if (showHome) {
    return (
      <RoomSettingsProvider value={roomSettings}>
        <div className="app">
          <HomeScreen onStart={() => setCreating(true)} />
        </div>
      </RoomSettingsProvider>
    );
  }

  if (showJoin) {
    return (
      <RoomSettingsProvider value={roomSettings}>
        <div className="app">
          <JoinModal
            userId={userId}
            createMode={room === null}
            initialName={name}
            onJoin={handleJoin}
            onBack={room === null ? () => setCreating(false) : undefined}
          />
        </div>
      </RoomSettingsProvider>
    );
  }

  return (
    <RoomSettingsProvider value={roomSettings}>
      <div className="app">
        <TopBar
          room={room}
          displayRoomName={roomName || DEFAULT_ROOM_NAME}
          editingRoomName={editingRoomName}
          roomNameDraft={roomNameDraft}
          setRoomNameDraft={setRoomNameDraft}
          skipRoomNameBlurRef={skipRoomNameBlurRef}
          onStartEdit={startRoomNameEdit}
          onCommitEdit={commitRoomNameEdit}
          onCancelEdit={cancelRoomNameEdit}
          connStatus={connStatus}
          health={health}
          peopleCount={people.length}
          onInvite={invite}
          inviteToast={inviteToast}
          people={people}
          onOpenPeople={() => setPeopleOpen(true)}
        />

        <ChatTranscript
          messages={messages}
          runStatus={runStatus}
          busyNotice={busyNotice}
          runOutput={runOutput}
          runStats={runStats}
          activeRunId={activeRunId}
          avatarSlots={
            new Map(
              people
                .filter((p) => p.avatarSlot != null)
                .map((p) => [p.userId, p.avatarSlot!]),
            )
          }
        />

        <Composer
          people={people}
          editorRef={parentRef}
          apiKey={apiKey}
          apiKeyDraft={apiKeyDraft}
          setApiKeyDraft={setApiKeyDraft}
          showApiKeyPanel={showApiKeyPanel}
          setShowApiKeyPanel={setShowApiKeyPanel}
          onSaveApiKey={saveApiKey}
          onRemoveApiKey={removeApiKey}
          onRun={run}
          sharedKeyActive={sharedKeyActive}
          onShareKey={shareKey}
          runStatus={runStatus}
          connStatus={connStatus}
          promptEmpty={promptEmpty}
        />

        <AnimatePresence>
          {peopleOpen && (
            <PeoplePanel
              key="people-panel"
              people={people}
              userId={userId}
              renameDraft={renameDraft}
              setRenameDraft={setRenameDraft}
              onCommitRename={commitRename}
              onClose={() => {
                setRenameDraft(null);
                setPeopleOpen(false);
              }}
              copied={copied}
              onCopyLink={copyLink}
              onNewRoom={newRoom}
            />
          )}
        </AnimatePresence>
      </div>
    </RoomSettingsProvider>
  );
}

export default App;
