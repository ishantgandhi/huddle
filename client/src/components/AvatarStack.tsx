import { Avatar } from "../avatar";
import type { PresencePerson } from "../types";

function Crown({ size = 18 }: { size?: number }) {
  return (
    <svg
      className="avatar-host-crown"
      width={size}
      height={size}
      viewBox="0 0 32 28"
      aria-hidden="true"
    >
      <path
        d="M4 22.5h24v3.5H4z"
        fill="#d4a017"
        opacity="0.35"
        transform="translate(0 1)"
      />
      <rect x="5" y="18" width="22" height="6" rx="2" fill="#F5C542" />
      <rect x="5" y="18" width="22" height="2.5" rx="1" fill="#FFE08A" />
      <path
        d="M6 18 L6 9 L11 15 L16 5 L21 15 L26 9 L26 18 Z"
        fill="#F5C542"
      />
      <path
        d="M8 18 L8 11.5 L11 15.5 L16 8 L21 15.5 L24 11.5 L24 18 Z"
        fill="#FFE08A"
        opacity="0.55"
      />
      <circle cx="16" cy="12.5" r="2.2" fill="#FF6B9A" />
      <circle cx="10.5" cy="15.5" r="1.5" fill="#3B82F6" />
      <circle cx="21.5" cy="15.5" r="1.5" fill="#22C55E" />
      <path
        d="M27 6.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"
        fill="#FFE08A"
      />
    </svg>
  );
}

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
        <span key={person.userId} className="avatar-stack-wrap">
          {person.isHost && <Crown />}
          <Avatar
            seed={person.userId}
            slot={person.avatarSlot}
            size={28}
            title={person.isHost ? `${person.name} (host)` : person.name}
            className="avatar-stack-item"
          />
        </span>
      ))}
    </button>
  );
}
