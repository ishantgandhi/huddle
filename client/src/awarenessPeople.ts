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
      byId.set(user.userId, { userId: user.userId, name: user.name });
    }
  }
  return Array.from(byId.values());
}
