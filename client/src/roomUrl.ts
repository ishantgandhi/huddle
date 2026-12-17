/** Room id in the URL and shared room-name helpers. */

export const DEFAULT_ROOM_NAME = "Untitled huddle";
export const MAX_ROOM_NAME_LENGTH = 40;

/** Put ?room=<id> in the address bar without a navigation. */
export function setRoomInUrl(roomId: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("room", roomId);
  window.history.replaceState(null, "", url);
}

/** Drop ?room= so the create-room gate can show again. */
export function clearRoomFromUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete("room");
  window.history.replaceState(null, "", url);
}

/** Room id from ?room=, or null when creating a new huddle. */
export function getRoomFromUrl(): string | null {
  return (
    new URLSearchParams(window.location.search).get("room")?.trim() || null
  );
}

/** URL room if present; otherwise generate one, write it with replaceState, return it. */
export function resolveRoomId(): string {
  const existing = getRoomFromUrl();
  if (existing) return existing;
  const roomId = crypto.randomUUID();
  setRoomInUrl(roomId);
  return roomId;
}

/** Trim, cap at 40, empty → "Untitled huddle". */
export function normalizeRoomName(raw: string): string {
  return raw.trim().slice(0, MAX_ROOM_NAME_LENGTH) || DEFAULT_ROOM_NAME;
}
