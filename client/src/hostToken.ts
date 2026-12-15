/** Persist host tokens per room in localStorage. Used when creating / rejoining. */

function storageKey(roomId: string): string {
  return `huddle:hostToken:${roomId}`;
}

/** Long random token: two UUIDs concatenated. */
export function generateHostToken(): string {
  return `${crypto.randomUUID()}${crypto.randomUUID()}`;
}

export function saveHostToken(roomId: string, token: string): void {
  try {
    localStorage.setItem(storageKey(roomId), token);
  } catch {
    // Quota / private mode — claim won't survive refresh
  }
}

/** Stored token for this room, or null if missing / unreadable. */
export function loadHostToken(roomId: string): string | null {
  try {
    return localStorage.getItem(storageKey(roomId));
  } catch {
    return null;
  }
}
