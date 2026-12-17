import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type * as Y from "yjs";
import type { WebsocketProvider } from "y-websocket";
import { getAvatarColor, pickFreeAvatarSlot } from "./avatar";
import { takenAvatarSlots } from "./awarenessPeople";
import { HomeScreen } from "./components/HomeScreen";
import { JoinModal } from "./components/JoinModal";
import { RoomScreen } from "./components/room/RoomScreen";
import { SERVER_URL } from "./config";
import { generateHostToken, saveHostToken } from "./hostToken";
import { loadIdentity, normalizeName, saveName } from "./identity";
import type { Mode } from "./protocol";
import {
  clearRoomFromUrl,
  DEFAULT_ROOM_NAME,
  getRoomFromUrl,
  normalizeRoomName,
  resolveRoomId,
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
import { useRoomSession } from "./hooks/useRoomSession";
import { sendRoomLock, sendRun, sendShareKey } from "./session/wsSend";
import "./App.css";

function App() {
  const [editorHost, setEditorHost] = useState<HTMLDivElement | null>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  const metaRef = useRef<Y.Map<unknown> | null>(null);
  const pendingRoomNameRef = useRef<string | null>(null);
  const claimModeRef = useRef<Mode | null>(null);
  const outputBufferRef = useRef("");
  const rafRef = useRef<number | null>(null);
  const skipRoomNameBlurRef = useRef(false);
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
  const [inviteToast, setInviteToast] = useState("");
  const [runStatus, setRunStatus] = useState<RunStatus>("idle");
  const [runOutput, setRunOutput] = useState("");
  const [busyNotice, setBusyNotice] = useState("");
  const [runStats, setRunStats] = useState<RunStats | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [promptEmpty, setPromptEmpty] = useState(true);
  const [apiKey, setApiKey] = useState("");
  const [apiKeyDraft, setApiKeyDraft] = useState("");
  const [showApiKeyPanel, setShowApiKeyPanel] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState<string | null>(null);
  const [roomName, setRoomName] = useState<string | null>(null);
  const [editingRoomName, setEditingRoomName] = useState(false);
  const [roomNameDraft, setRoomNameDraft] = useState("");
  const [creating, setCreating] = useState(false);
  const [roomSettings, setRoomSettings] = useState<RoomSettingsState>(
    DEFAULT_ROOM_SETTINGS,
  );
  const [sharedKeyActive, setSharedKeyActive] = useState(false);
  const [locked, setLocked] = useState(false);

  const isHostRef = useRef(false);
  isHostRef.current = roomSettings.isHost;

  const reduce = useReducedMotion();
  const needsGate = !name || room === null;
  const showHome = room === null && !creating;
  const showJoin = needsGate && !showHome;
  const ready = Boolean(name) && room !== null;
  const screen = showHome ? "home" : showJoin ? "join" : "room";
  const pageMotion = reduce
    ? undefined
    : {
        initial: { opacity: 0, y: 14 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -10 },
        transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const },
      };

  function showToast(text: string) {
    setInviteToast(text);
    window.setTimeout(() => setInviteToast(""), 2000);
  }

  useRoomSession({
    ready,
    room,
    name,
    userId,
    editorHost,
    providerRef,
    metaRef,
    pendingRoomNameRef,
    claimModeRef,
    avatarSlotRef,
    isHostRef,
    outputBufferRef,
    rafRef,
    setConnStatus,
    setRunStatus,
    setRunOutput,
    setRunStats,
    setActiveRunId,
    setMessages,
    setPromptEmpty,
    setRoomName,
    setEditingRoomName,
    setRoomSettings,
    setSharedKeyActive,
    setLocked,
    setPeople,
    setBusyNotice,
    setShowApiKeyPanel,
    onToast: showToast,
  });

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
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && renameDraft === null) setPeopleOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [peopleOpen, renameDraft]);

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
      isHost: roomSettings.isHost,
    });
  }, [name, userId, roomSettings.isHost]);

  function handleJoin(nextName: string, roomTitle?: string, mode?: Mode) {
    saveName(nextName);
    setName(nextName);
    if (room === null) {
      const roomId = resolveRoomId();
      const token = generateHostToken();
      saveHostToken(roomId, token);
      claimModeRef.current = mode ?? null;
      pendingRoomNameRef.current = roomTitle ?? DEFAULT_ROOM_NAME;
      setRoom(roomId);
    }
  }

  function commitRename() {
    if (renameDraft === null || !name) return;
    const next = normalizeName(renameDraft, name);
    saveName(next);
    setName(next);
    setRenameDraft(null);
  }

  function startRoomNameEdit() {
    setRoomNameDraft(roomName || DEFAULT_ROOM_NAME);
    setEditingRoomName(true);
  }

  function commitRoomNameEdit() {
    if (!editingRoomName) return;
    metaRef.current?.set("roomName", normalizeRoomName(roomNameDraft));
    setEditingRoomName(false);
  }

  function cancelRoomNameEdit() {
    skipRoomNameBlurRef.current = true;
    setEditingRoomName(false);
  }

  async function copyLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  async function invite() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Invite copied");
    } catch {
      // Clipboard permission denied
    }
  }

  function shareKey(key: string | null) {
    const ws = providerRef.current?.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    sendShareKey(ws, key);
  }

  function setRoomLock(next: boolean) {
    const ws = providerRef.current?.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    sendRoomLock(ws, next);
  }

  function newRoom() {
    clearRoomFromUrl();
    pendingRoomNameRef.current = null;
    setCreating(false);
    setRoom(null);
    setPeople([]);
    setRoomName(null);
  }

  function run() {
    const ws = providerRef.current?.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    sendRun(ws, {
      apiKey: apiKey || undefined,
      senderId: userId,
      senderName: name,
    });
  }

  return (
    <RoomSettingsProvider value={roomSettings}>
      <div className="app">
        <AnimatePresence mode="wait">
          {screen === "home" && (
            <motion.div key="home" className="app-screen" {...pageMotion}>
              <HomeScreen onStart={() => setCreating(true)} />
            </motion.div>
          )}

          {screen === "join" && (
            <motion.div key="join" className="app-screen" {...pageMotion}>
              <JoinModal
                userId={userId}
                roomId={room}
                createMode={room === null}
                initialName={name}
                onJoin={handleJoin}
                onBack={room === null ? () => setCreating(false) : undefined}
                onCreateRoom={
                  room !== null
                    ? () => {
                        clearRoomFromUrl();
                        setRoom(null);
                        setCreating(true);
                      }
                    : undefined
                }
              />
            </motion.div>
          )}

          {screen === "room" && (
            <motion.div
              key="room"
              className="app-screen app-screen-room"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduce ? undefined : { opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <RoomScreen
                room={room}
                roomName={roomName}
                editingRoomName={editingRoomName}
                roomNameDraft={roomNameDraft}
                setRoomNameDraft={setRoomNameDraft}
                skipRoomNameBlurRef={skipRoomNameBlurRef}
                onStartEdit={startRoomNameEdit}
                onCommitEdit={commitRoomNameEdit}
                onCancelEdit={cancelRoomNameEdit}
                connStatus={connStatus}
                health={health}
                people={people}
                onInvite={invite}
                inviteToast={inviteToast}
                locked={locked}
                onToggleLock={() => setRoomLock(!locked)}
                messages={messages}
                runStatus={runStatus}
                busyNotice={busyNotice}
                runOutput={runOutput}
                runStats={runStats}
                activeRunId={activeRunId}
                editorRef={setEditorHost}
                apiKey={apiKey}
                apiKeyDraft={apiKeyDraft}
                setApiKeyDraft={setApiKeyDraft}
                showApiKeyPanel={showApiKeyPanel}
                setShowApiKeyPanel={setShowApiKeyPanel}
                onSaveApiKey={() => {
                  setApiKey(apiKeyDraft.trim());
                  setShowApiKeyPanel(false);
                }}
                onRemoveApiKey={() => {
                  setApiKey("");
                  setApiKeyDraft("");
                  setShowApiKeyPanel(false);
                }}
                onRun={run}
                sharedKeyActive={sharedKeyActive}
                onShareKey={shareKey}
                promptEmpty={promptEmpty}
                peopleOpen={peopleOpen}
                setPeopleOpen={setPeopleOpen}
                userId={userId}
                renameDraft={renameDraft}
                setRenameDraft={setRenameDraft}
                onCommitRename={commitRename}
                copied={copied}
                onCopyLink={copyLink}
                onNewRoom={newRoom}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </RoomSettingsProvider>
  );
}

export default App;
