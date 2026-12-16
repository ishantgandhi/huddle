import type { MutableRefObject } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ConnStatus, PresencePerson } from "../types";
import { MODE_OPTIONS } from "../protocol";
import { useRoomSettings } from "../roomSettings";
import { MAX_ROOM_NAME_LENGTH } from "../roomUrl";
import { AvatarStack } from "./AvatarStack";
import { ModeIcon } from "./ModeIcon";

/** Logo, editable room title, invite, and avatar stack. */
export function TopBar({
  room,
  displayRoomName,
  editingRoomName,
  roomNameDraft,
  setRoomNameDraft,
  skipRoomNameBlurRef,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  connStatus,
  health,
  peopleCount,
  onInvite,
  inviteToast,
  people,
  onOpenPeople,
}: {
  room: string | null;
  displayRoomName: string;
  editingRoomName: boolean;
  roomNameDraft: string;
  setRoomNameDraft: (value: string) => void;
  skipRoomNameBlurRef: MutableRefObject<boolean>;
  onStartEdit: () => void;
  onCommitEdit: () => void;
  onCancelEdit: () => void;
  connStatus: ConnStatus;
  health: "checking" | "connected" | "offline";
  peopleCount: number;
  onInvite: () => void;
  inviteToast: string;
  people: PresencePerson[];
  onOpenPeople: () => void;
}) {
  const reduce = useReducedMotion();
  const { mode, isHost } = useRoomSettings();
  const modeOption = MODE_OPTIONS.find((o) => o.value === mode);

  return (
    <motion.header
      className="topbar"
      initial={reduce ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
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
              onCommitEdit();
            }
            if (e.key === "Escape") {
              e.preventDefault();
              onCancelEdit();
            }
          }}
          onBlur={() => {
            if (skipRoomNameBlurRef.current) {
              skipRoomNameBlurRef.current = false;
              return;
            }
            onCommitEdit();
          }}
        />
      ) : (
        <button
          type="button"
          className="room-name"
          title={room ?? undefined}
          onClick={onStartEdit}
        >
          <span className="room-name-text">{displayRoomName}</span>
          <span className="room-name-edit" aria-hidden="true">
            ✎
          </span>
        </button>
      )}
      <div className="topbar-right">
        <span className="mode-label" title={modeOption?.title}>
          <ModeIcon mode={mode} size={18} />
          {modeOption?.short}
        </span>
        {isHost && <span className="host-chip">You're the host</span>}
        <span
          className={`conn-dot conn-${connStatus}`}
          title={`${connStatus} · server ${health}${peopleCount ? ` · ${peopleCount} here` : ""}`}
        />
        <div className="invite-wrap">
          <motion.button
            type="button"
            className="btn-invite"
            onClick={onInvite}
            whileHover={reduce ? undefined : { scale: 1.03 }}
            whileTap={reduce ? undefined : { scale: 0.97 }}
          >
            Invite
          </motion.button>
          <AnimatePresence>
            {inviteToast && (
              <motion.div
                className="toast toast-invite"
                initial={reduce ? false : { opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduce ? undefined : { opacity: 0, y: 4, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 420, damping: 28 }}
              >
                {inviteToast}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <AvatarStack people={people} onClick={onOpenPeople} />
      </div>
    </motion.header>
  );
}
