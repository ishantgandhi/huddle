import { useRef, useState, type FormEvent } from "react";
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
}: {
  userId: string;
  createMode: boolean;
  initialName: string | null;
  onJoin: (name: string, roomTitle?: string) => void;
}) {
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
      <form className="join-modal" onSubmit={submit}>
        <Avatar seed={userId} size={64} title="Your avatar" />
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
        <button type="submit">{createMode ? "Create" : "Join"}</button>
      </form>
    </div>
  );
}
