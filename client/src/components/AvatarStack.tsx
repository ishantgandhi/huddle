import { Avatar } from "../avatar";
import type { PresencePerson } from "../types";

/** Overlapping avatars for the top bar (iMessage-style). */
export function AvatarStack({
  people,
  onClick,
}: {
  people: PresencePerson[];
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="avatar-stack"
      onClick={onClick}
      aria-label="Show people in room"
    >
      {people.map((person) => (
        <Avatar
          key={person.userId}
          seed={person.userId}
          slot={person.avatarSlot}
          size={28}
          title={person.name}
          className="avatar-stack-item"
        />
      ))}
    </button>
  );
}
