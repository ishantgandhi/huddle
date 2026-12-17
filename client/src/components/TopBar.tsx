import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ConnStatus, PresencePerson } from "../types";
import { MODE_OPTIONS } from "../protocol";
import { useRoomSettings } from "../roomSettings";
import { MAX_ROOM_NAME_LENGTH } from "../roomUrl";
import { AvatarStack } from "./AvatarStack";
import { ModeIcon } from "./ModeIcon";

const BURST_MS = 900;
const RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

/** Closed padlock when locked, open shackle when unlocked. */
function LockGlyph({ locked, size = 18 }: { locked: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      {locked ? (
        <path d="M12 2a5 5 0 0 0-5 5v3H5.5A1.5 1.5 0 0 0 4 11.5v9A1.5 1.5 0 0 0 5.5 22h13a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 18.5 10H17V7a5 5 0 0 0-5-5zm3 8H9V7a3 3 0 1 1 6 0v3zm-3 3.25a1.75 1.75 0 0 1 .75 3.33V18a.75.75 0 0 1-1.5 0v-1.42a1.75 1.75 0 0 1 .75-3.33z" />
      ) : (
        <path d="M12 2a5 5 0 0 1 5 5v1.25a.75.75 0 0 1-1.5 0V7a3.5 3.5 0 0 0-7 0v3h9.5A1.5 1.5 0 0 1 20 11.5v9A1.5 1.5 0 0 1 18.5 22h-13A1.5 1.5 0 0 1 4 20.5v-9A1.5 1.5 0 0 1 5.5 10H7V7a5 5 0 0 1 5-5zm0 11.25a1.75 1.75 0 0 0-.75 3.33V18a.75.75 0 0 0 1.5 0v-1.42a1.75 1.75 0 0 0-.75-3.33z" />
      )}
    </svg>
  );
}

/** Short gold rays that shoot out of the lock, then fade. */
function LockBurst({ burstKey }: { burstKey: number }) {
  return (
    <span className="lock-burst" key={burstKey} aria-hidden="true">
      {RAY_ANGLES.map((deg) => (
        <span
          key={deg}
          className="lock-burst-ray"
          style={{ ["--ray-angle" as string]: `${deg}deg` }}
        />
      ))}
    </span>
  );
}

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
  locked,
  onToggleLock,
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
  locked: boolean;
  onToggleLock: () => void;
}) {
  const reduce = useReducedMotion();
  const { mode, isHost } = useRoomSettings();
  const modeOption = MODE_OPTIONS.find((o) => o.value === mode);
  const [burstKey, setBurstKey] = useState(0);
  const [bursting, setBursting] = useState(false);
  const [lockToast, setLockToast] = useState<string | null>(null);
  const wasLocked = useRef(locked);

  useEffect(() => {
    if (locked === wasLocked.current) return;
    wasLocked.current = locked;

    setLockToast(locked ? "Room locked" : "Room unlocked");
    const toastTimer = window.setTimeout(() => setLockToast(null), 2200);

    if (reduce) return () => window.clearTimeout(toastTimer);

    setBursting(true);
    setBurstKey((k) => k + 1);
    const burstTimer = window.setTimeout(() => setBursting(false), BURST_MS);
    return () => {
      window.clearTimeout(toastTimer);
      window.clearTimeout(burstTimer);
    };
  }, [locked, reduce]);

  const lockControl = (
    <span className="lock-control">
      {bursting && !reduce && <LockBurst burstKey={burstKey} />}
      {isHost ? (
        <motion.button
          type="button"
          className={`btn-lock-icon${locked ? " is-locked" : ""}`}
          onClick={onToggleLock}
          aria-label={locked ? "Unlock room" : "Lock room"}
          title={locked ? "Unlock room" : "Lock room"}
          whileHover={reduce ? undefined : { scale: 1.06 }}
          whileTap={reduce ? undefined : { scale: 0.94 }}
        >
          <LockGlyph locked={locked} />
        </motion.button>
      ) : (
        <span className="btn-lock-icon is-locked" title="Room locked">
          <LockGlyph locked />
        </span>
      )}
      <AnimatePresence>
        {lockToast && (
          <motion.span
            className="lock-celebrate-text"
            role="status"
            initial={reduce ? false : { opacity: 0, y: 4, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={reduce ? undefined : { opacity: 0, y: 2, x: "-50%" }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
          >
            {lockToast}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );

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
          {(isHost || locked) && lockControl}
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
