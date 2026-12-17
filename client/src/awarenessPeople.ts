import type { AwarenessUser, PresencePerson } from "./types";

/** Dedupe awareness entries by userId (two tabs → one person). */
export function peopleFromAwareness(
  states: Map<number, Record<string, unknown>>,
): PresencePerson[] {
  const byId = new Map<string, PresencePerson>();
  for (const state of states.values()) {
    const user = state.user as AwarenessUser | undefined;
    if (!user?.userId || !user.name) continue;
    if (!byId.has(user.userId)) {
      byId.set(user.userId, {
        userId: user.userId,
        name: user.name,
        ...(typeof user.avatarSlot === "number"
          ? { avatarSlot: user.avatarSlot }
          : {}),
        ...(user.isHost ? { isHost: true } : {}),
      });
    } else if (user.isHost) {
      // Another tab of the same user may be the host socket
      byId.get(user.userId)!.isHost = true;
    }
  }
  return Array.from(byId.values());
}

/** Slots already claimed by everyone except maybe ourselves. */
export function takenAvatarSlots(
  states: Map<number, Record<string, unknown>>,
  exceptUserId?: string,
): Set<number> {
  const taken = new Set<number>();
  for (const state of states.values()) {
    const user = state.user as AwarenessUser | undefined;
    if (!user?.userId || user.userId === exceptUserId) continue;
    if (typeof user.avatarSlot === "number") taken.add(user.avatarSlot);
  }
  return taken;
}
