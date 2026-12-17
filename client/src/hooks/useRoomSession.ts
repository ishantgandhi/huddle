import {
  useEffect,
  type Dispatch,
  type MutableRefObject,
  type RefObject,
  type SetStateAction,
} from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { EditorState } from "@codemirror/state";
import { EditorView, basicSetup } from "codemirror";
import { yCollab } from "y-codemirror.next";
import { getAvatarColor, pickFreeAvatarSlot } from "../avatar";
import { peopleFromAwareness, takenAvatarSlots } from "../awarenessPeople";
import { parseChatMessage } from "../chatMessages";
import { WS_URL } from "../config";
import { loadHostToken } from "../hostToken";
import {
  MSG_ROOM_EVENT,
  MSG_RUN_EVENT,
  type Mode,
} from "../protocol";
import { applyRoomEvent, applyRunEvent } from "../session/roomEvents";
import { DEFAULT_ROOM_SETTINGS, type RoomSettingsState } from "../roomSettings";
import { DEFAULT_ROOM_NAME } from "../roomUrl";
import type {
  ChatMessage,
  ConnStatus,
  PresencePerson,
  RunStats,
  RunStatus,
} from "../types";
import { sendHello } from "../session/wsSend";

type Toast = (text: string) => void;

/** Wire Yjs doc + websocket + editor for one room session. */
export function useRoomSession(opts: {
  ready: boolean;
  room: string | null;
  name: string | null;
  userId: string;
  parentRef: RefObject<HTMLDivElement | null>;
  providerRef: MutableRefObject<WebsocketProvider | null>;
  metaRef: MutableRefObject<Y.Map<unknown> | null>;
  pendingRoomNameRef: MutableRefObject<string | null>;
  claimModeRef: MutableRefObject<Mode | null>;
  avatarSlotRef: MutableRefObject<number | null>;
  isHostRef: MutableRefObject<boolean>;
  outputBufferRef: MutableRefObject<string>;
  rafRef: MutableRefObject<number | null>;
  setConnStatus: Dispatch<SetStateAction<ConnStatus>>;
  setRunStatus: Dispatch<SetStateAction<RunStatus>>;
  setRunOutput: Dispatch<SetStateAction<string>>;
  setRunStats: Dispatch<SetStateAction<RunStats | null>>;
  setActiveRunId: Dispatch<SetStateAction<string | null>>;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  setPromptEmpty: Dispatch<SetStateAction<boolean>>;
  setRoomName: Dispatch<SetStateAction<string | null>>;
  setEditingRoomName: Dispatch<SetStateAction<boolean>>;
  setRoomSettings: Dispatch<SetStateAction<RoomSettingsState>>;
  setSharedKeyActive: Dispatch<SetStateAction<boolean>>;
  setLocked: Dispatch<SetStateAction<boolean>>;
  setPeople: Dispatch<SetStateAction<PresencePerson[]>>;
  setBusyNotice: Dispatch<SetStateAction<string>>;
  setShowApiKeyPanel: Dispatch<SetStateAction<boolean>>;
  onToast: Toast;
}) {
  const {
    ready,
    room,
    name,
    userId,
    parentRef,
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
    onToast,
  } = opts;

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
    setLocked(false);
    avatarSlotRef.current = null;
    outputBufferRef.current = "";

    function cancelPendingAndClearBuffer() {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      outputBufferRef.current = "";
    }

    function flushOutputNow() {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setRunOutput(outputBufferRef.current);
    }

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
    const ymeta = ydoc.getMap<unknown>("meta");
    metaRef.current = ymeta;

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
      sendHello(ws, payload);
    };
    provider.on("status", onStatus);

    const onConnectionClose = (event: CloseEvent | null) => {
      if (event?.reason !== "room locked") return;
      provider.disconnect();
      onToast("Host has locked this room");
    };
    provider.on("connection-close", onConnectionClose);

    const onMeta = () => {
      const value = ymeta.get("roomName");
      setRoomName(typeof value === "string" ? value : null);
    };
    ymeta.observe(onMeta);
    onMeta();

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

    provider.messageHandlers[MSG_ROOM_EVENT] = (_encoder, decoder) => {
      applyRoomEvent(decoder, {
        setSharedKeyActive,
        setLocked,
        setRoomSettings,
      });
    };

    provider.messageHandlers[MSG_RUN_EVENT] = (_encoder, decoder) => {
      applyRunEvent(decoder, {
        cancelPendingAndClearBuffer,
        flushOutputNow,
        scheduleFlush,
        outputBufferRef,
        setBusyNotice,
        setRunStats,
        setRunStatus,
        setRunOutput,
        setActiveRunId,
        setShowApiKeyPanel,
        onToast,
      });
    };

    function publishLocalUser() {
      const taken = takenAvatarSlots(provider.awareness.getStates(), userId);
      let slot = avatarSlotRef.current;
      if (slot == null || taken.has(slot)) {
        slot = pickFreeAvatarSlot(userId, taken);
        avatarSlotRef.current = slot;
      }
      const color = getAvatarColor(userId, slot);
      const isHost = isHostRef.current;
      const current = provider.awareness.getLocalState()?.user as
        | {
            userId?: string;
            name?: string;
            avatarSlot?: number;
            color?: string;
            isHost?: boolean;
          }
        | undefined;
      if (
        current?.userId === userId &&
        current.name === name &&
        current.avatarSlot === slot &&
        current.color === color &&
        Boolean(current.isHost) === isHost
      ) {
        return;
      }
      provider.awareness.setLocalStateField("user", {
        userId,
        name,
        avatarSlot: slot,
        color,
        isHost,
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
      provider.off("connection-close", onConnectionClose);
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
}
