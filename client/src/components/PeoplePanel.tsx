import { motion, useReducedMotion } from "framer-motion";
import { Avatar } from "../avatar";
import { MAX_NAME_LENGTH } from "../identity";
import type { PresencePerson } from "../types";

/** Right-side list of people in the room, with rename for yourself. */
export function PeoplePanel({
  people,
  userId,
  renameDraft,
  setRenameDraft,
  onCommitRename,
  onClose,
  copied,
  onCopyLink,
  onNewRoom,
}: {
  people: PresencePerson[];
  userId: string;
  renameDraft: string | null;
  setRenameDraft: (value: string | null) => void;
  onCommitRename: () => void;
  onClose: () => void;
  copied: boolean;
  onCopyLink: () => void;
  onNewRoom: () => void;
}) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className="people-layer"
      initial={false}
      exit={reduce ? undefined : { opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <motion.button
        type="button"
        className="panel-backdrop"
        aria-label="Close people panel"
        onClick={onClose}
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
      />
      <motion.aside
        className="people-panel"
        role="dialog"
        aria-label="People"
        initial={reduce ? false : { x: "100%" }}
        animate={{ x: 0 }}
        exit={reduce ? undefined : { x: "100%" }}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
      >
        <div className="people-panel-header">
          <h2>People</h2>
          <button
            type="button"
            className="panel-close"
            aria-label="Close"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <ul className="people-list">
          {people.map((person, i) => {
            const isYou = person.userId === userId;
            const editing = isYou && renameDraft !== null;
            return (
              <motion.li
                key={person.userId}
                initial={reduce ? false : { opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  delay: reduce ? 0 : 0.04 + i * 0.04,
                  type: "spring",
                  stiffness: 400,
                  damping: 28,
                }}
              >
                <Avatar
                  seed={person.userId}
                  slot={person.avatarSlot}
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
                        onCommitRename();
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
                      isYou ? () => setRenameDraft(person.name) : undefined
                    }
                    disabled={!isYou}
                  >
                    {person.name}
                    {isYou && <span className="you"> (you)</span>}
                    {person.isHost && (
                      <span className="host-label"> · host</span>
                    )}
                  </button>
                )}
              </motion.li>
            );
          })}
        </ul>
        <div className="panel-footer">
          <button type="button" onClick={onCopyLink}>
            {copied ? "Copied" : "Copy link"}
          </button>
          <button type="button" onClick={onNewRoom}>
            New room
          </button>
        </div>
      </motion.aside>
    </motion.div>
  );
}
