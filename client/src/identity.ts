/** Persist local user id + display name in localStorage. Used by App on load/join/rename. */

const USER_ID_KEY = "huddle.userId";
const USER_NAME_KEY = "huddle.userName";

export const MAX_NAME_LENGTH = 24;

const ADJECTIVES = [
  "Curious",
  "Happy",
  "Brave",
  "Calm",
  "Witty",
  "Sunny",
  "Gentle",
  "Quick",
  "Cozy",
  "Bright",
  "Lucky",
  "Nimble",
];

const NOUNS = [
  "Otter",
  "Fox",
  "Panda",
  "Sparrow",
  "Koala",
  "Badger",
  "Finch",
  "Puffin",
  "Mango",
  "Cedar",
  "Pixel",
  "Comet",
];

/** Random display name like "Curious Otter". */
export function randomFriendlyName(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]!;
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)]!;
  return `${adj} ${noun}`.slice(0, MAX_NAME_LENGTH);
}

/** Trim, cap length, and fall back when empty. */
export function normalizeName(raw: string, fallback: string): string {
  const trimmed = raw.trim().slice(0, MAX_NAME_LENGTH);
  return trimmed || fallback;
}

/** Load existing userId or create one; name may be null until Join. */
export function loadIdentity(): { userId: string; name: string | null } {
  let userId = localStorage.getItem(USER_ID_KEY);
  if (!userId) {
    userId = crypto.randomUUID();
    localStorage.setItem(USER_ID_KEY, userId);
  }
  const name = localStorage.getItem(USER_NAME_KEY);
  return { userId, name: name && name.trim() ? name : null };
}

/** Persist a display name after Join or rename. */
export function saveName(name: string) {
  localStorage.setItem(USER_NAME_KEY, name);
}
