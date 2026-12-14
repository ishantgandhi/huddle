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
  return (
    <>
      <button
        type="button"
        className="panel-backdrop"
        aria-label="Close people panel"
        onClick={onClose}
      />
      <aside className="people-panel" role="dialog" aria-label="People">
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
          {people.map((person) => {
            const isYou = person.userId === userId;
            const editing = isYou && renameDraft !== null;
            return (
              <li key={person.userId}>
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
                  </button>
                )}
              </li>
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
      </aside>
    </>
  );
}
