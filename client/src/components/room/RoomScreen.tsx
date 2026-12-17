import type {
  Dispatch,
  MutableRefObject,
  RefObject,
  SetStateAction,
} from "react";
import { AnimatePresence } from "framer-motion";
import { DEFAULT_ROOM_NAME } from "../../roomUrl";
import type {
  ChatMessage,
  ConnStatus,
  PresencePerson,
  RunStats,
  RunStatus,
} from "../../types";
import { ChatTranscript } from "../ChatTranscript";
import { Composer } from "../Composer";
import { PeoplePanel } from "../PeoplePanel";
import { TopBar } from "../TopBar";

/** In-room UI: top bar, chat, composer, people panel. */
export function RoomScreen({
  room,
  roomName,
  editingRoomName,
  roomNameDraft,
  setRoomNameDraft,
  skipRoomNameBlurRef,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  connStatus,
  health,
  people,
  onInvite,
  inviteToast,
  locked,
  onToggleLock,
  messages,
  runStatus,
  busyNotice,
  runOutput,
  runStats,
  activeRunId,
  parentRef,
  apiKey,
  apiKeyDraft,
  setApiKeyDraft,
  showApiKeyPanel,
  setShowApiKeyPanel,
  onSaveApiKey,
  onRemoveApiKey,
  onRun,
  sharedKeyActive,
  onShareKey,
  promptEmpty,
  peopleOpen,
  setPeopleOpen,
  userId,
  renameDraft,
  setRenameDraft,
  onCommitRename,
  copied,
  onCopyLink,
  onNewRoom,
}: {
  room: string | null;
  roomName: string | null;
  editingRoomName: boolean;
  roomNameDraft: string;
  setRoomNameDraft: (value: string) => void;
  skipRoomNameBlurRef: MutableRefObject<boolean>;
  onStartEdit: () => void;
  onCommitEdit: () => void;
  onCancelEdit: () => void;
  connStatus: ConnStatus;
  health: "checking" | "connected" | "offline";
  people: PresencePerson[];
  onInvite: () => void;
  inviteToast: string;
  locked: boolean;
  onToggleLock: () => void;
  messages: ChatMessage[];
  runStatus: RunStatus;
  busyNotice: string;
  runOutput: string;
  runStats: RunStats | null;
  activeRunId: string | null;
  parentRef: RefObject<HTMLDivElement | null>;
  apiKey: string;
  apiKeyDraft: string;
  setApiKeyDraft: (value: string) => void;
  showApiKeyPanel: boolean;
  setShowApiKeyPanel: Dispatch<SetStateAction<boolean>>;
  onSaveApiKey: () => void;
  onRemoveApiKey: () => void;
  onRun: () => void;
  sharedKeyActive: boolean;
  onShareKey: (key: string | null) => void;
  promptEmpty: boolean;
  peopleOpen: boolean;
  setPeopleOpen: Dispatch<SetStateAction<boolean>>;
  userId: string;
  renameDraft: string | null;
  setRenameDraft: (value: string | null) => void;
  onCommitRename: () => void;
  copied: boolean;
  onCopyLink: () => void;
  onNewRoom: () => void;
}) {
  return (
    <>
      <TopBar
        room={room}
        displayRoomName={roomName || DEFAULT_ROOM_NAME}
        editingRoomName={editingRoomName}
        roomNameDraft={roomNameDraft}
        setRoomNameDraft={setRoomNameDraft}
        skipRoomNameBlurRef={skipRoomNameBlurRef}
        onStartEdit={onStartEdit}
        onCommitEdit={onCommitEdit}
        onCancelEdit={onCancelEdit}
        connStatus={connStatus}
        health={health}
        peopleCount={people.length}
        onInvite={onInvite}
        inviteToast={inviteToast}
        people={people}
        onOpenPeople={() => setPeopleOpen(true)}
        locked={locked}
        onToggleLock={onToggleLock}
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
        onSaveApiKey={onSaveApiKey}
        onRemoveApiKey={onRemoveApiKey}
        onRun={onRun}
        sharedKeyActive={sharedKeyActive}
        onShareKey={onShareKey}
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
            onCommitRename={onCommitRename}
            onClose={() => {
              setRenameDraft(null);
              setPeopleOpen(false);
            }}
            copied={copied}
            onCopyLink={onCopyLink}
            onNewRoom={onNewRoom}
          />
        )}
      </AnimatePresence>
    </>
  );
}
