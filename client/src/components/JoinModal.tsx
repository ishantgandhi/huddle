import { useRef, useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Avatar } from "../avatar";
import {
  MAX_NAME_LENGTH,
  normalizeName,
  randomFriendlyName,
} from "../identity";
import {
  DEFAULT_ROOM_NAME,
  MAX_ROOM_NAME_LENGTH,
  normalizeRoomName,
} from "../roomUrl";

/** Gate before connecting: name only for invites; name + room title when creating. */
export function JoinModal({
  userId,
  createMode,
  initialName,
  onJoin,
  onBack,
}: {
  userId: string;
  createMode: boolean;
  initialName: string | null;
  onJoin: (name: string, roomTitle?: string) => void;
  /** Shown on create flow so users can return to the home screen. */
  onBack?: () => void;
}) {
  const reduce = useReducedMotion();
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
      <motion.form
        className="join-modal"
        onSubmit={submit}
        initial={reduce ? false : { opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? undefined : { opacity: 0, y: 10, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
      >
        {onBack && (
          <button
            type="button"
            className="join-back"
            onClick={onBack}
            aria-label="Back to home"
          >
            ← Back
          </button>
        )}
        <motion.div
          initial={reduce ? false : { scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 400, damping: 22, delay: 0.05 }}
        >
          <Avatar seed={userId} size={64} title="Your avatar" />
        </motion.div>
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
        <motion.button
          type="submit"
          whileHover={reduce ? undefined : { scale: 1.02 }}
          whileTap={reduce ? undefined : { scale: 0.98 }}
        >
          {createMode ? "Create" : "Join"}
        </motion.button>
      </motion.form>
    </div>
  );
}
