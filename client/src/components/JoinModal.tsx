import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Avatar } from "../avatar";
import { SERVER_URL } from "../config";
import { MODE_OPTIONS, type Mode } from "../protocol";
import { ModeDiagram } from "./ModeIcon";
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
  roomId,
  createMode,
  initialName,
  onJoin,
  onBack,
  onCreateRoom,
}: {
  userId: string;
  /** Invite room id — used to preflight lock before Join. */
  roomId?: string | null;
  createMode: boolean;
  initialName: string | null;
  onJoin: (name: string, roomTitle?: string, mode?: Mode) => void;
  /** Shown on create flow so users can return to the home screen. */
  onBack?: () => void;
  /** When the invite room is locked — start a fresh create flow. */
  onCreateRoom?: () => void;
}) {
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState(
    () => initialName ?? randomFriendlyName(),
  );
  const fallbackRef = useRef(draft);
  const [roomDraft, setRoomDraft] = useState(DEFAULT_ROOM_NAME);
  const [mode, setMode] = useState<Mode>("own-key");
  const [blocked, setBlocked] = useState<string | null>(null);
  const [checking, setChecking] = useState(() => Boolean(roomId && !createMode));
  const selected = MODE_OPTIONS.find((o) => o.value === mode)!;

  useEffect(() => {
    if (createMode || !roomId) {
      setBlocked(null);
      setChecking(false);
      return;
    }

    let cancelled = false;
    let first = true;
    setChecking(true);

    async function checkAccess() {
      try {
        const res = await fetch(
          `${SERVER_URL}/room/${encodeURIComponent(roomId!)}/access?userId=${encodeURIComponent(userId)}`,
        );
        const data = (await res.json()) as { ok?: boolean; reason?: string };
        if (cancelled) return;
        setBlocked(
          data.ok === false && data.reason === "locked"
            ? "Host has locked this room"
            : null,
        );
      } catch {
        // Network hiccup — keep last known state; WS gate still applies
      } finally {
        if (!cancelled && first) {
          first = false;
          setChecking(false);
        }
      }
    }

    void checkAccess();
    const timer = window.setInterval(checkAccess, 500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [createMode, roomId, userId]);

  /** Save identity (and optional room title) then enter. */
  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (blocked || checking) return;
    const nextName = normalizeName(draft, fallbackRef.current);
    if (createMode) {
      onJoin(nextName, normalizeRoomName(roomDraft), mode);
      return;
    }
    onJoin(nextName);
  }

  return (
    <div className="join-overlay">
      <motion.form
        className="join-modal"
        onSubmit={submit}
        layout={!reduce}
        initial={false}
        animate={{ opacity: 1, y: 0, scale: 1 }}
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
        <AnimatePresence initial={false}>
          {blocked && (
            <motion.p
              className="join-blocked"
              role="alert"
              initial={reduce ? false : { opacity: 0, y: -8, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={reduce ? undefined : { opacity: 0, y: -6, height: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              {blocked}
            </motion.p>
          )}
        </AnimatePresence>
        <motion.input
          layout={!reduce}
          autoFocus
          value={draft}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Your name"
          aria-label="Display name"
          disabled={Boolean(blocked)}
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
        {createMode && (
          <fieldset className="join-mode">
            <legend>Who can run?</legend>
            <div className="join-mode-grid">
              {MODE_OPTIONS.map((o) => (
                <label
                  key={o.value}
                  className={`join-mode-card${mode === o.value ? " is-selected" : ""}`}
                  title={o.title}
                >
                  <input
                    type="radio"
                    name="mode"
                    value={o.value}
                    checked={mode === o.value}
                    onChange={() => setMode(o.value)}
                  />
                  <ModeDiagram mode={o.value} />
                  <span className="join-mode-name">{o.short}</span>
                </label>
              ))}
            </div>
            <p className="join-mode-desc">
              <strong>{selected.title}.</strong> {selected.desc}
            </p>
            {mode === "shared-key" && (
              <p className="join-mode-note">
                Your key is held in server memory only and wiped when you leave.
              </p>
            )}
          </fieldset>
        )}
        <motion.button
          type="submit"
          layout={!reduce}
          disabled={Boolean(blocked) || checking}
          whileHover={
            reduce || blocked || checking ? undefined : { scale: 1.02 }
          }
          whileTap={
            reduce || blocked || checking ? undefined : { scale: 0.98 }
          }
        >
          {createMode ? "Create" : checking ? "Checking…" : "Join"}
        </motion.button>
        <AnimatePresence initial={false}>
          {blocked && onCreateRoom && (
            <motion.button
              type="button"
              className="join-create-room"
              onClick={onCreateRoom}
              initial={reduce ? false : { opacity: 0, y: 8, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={reduce ? undefined : { opacity: 0, y: 6, height: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              Create a new room
            </motion.button>
          )}
        </AnimatePresence>
      </motion.form>
    </div>
  );
}
