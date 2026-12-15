import { createContext, useContext } from "react";
import type { Mode } from "./protocol";

export type RoomSettingsState = {
  mode: Mode;
  isHost: boolean;
};

export const DEFAULT_ROOM_SETTINGS: RoomSettingsState = {
  mode: "own-key",
  isHost: false,
};

const RoomSettingsContext =
  createContext<RoomSettingsState>(DEFAULT_ROOM_SETTINGS);

export const RoomSettingsProvider = RoomSettingsContext.Provider;

/** Mode + isHost from the server settings reply. Defaults until hello returns. */
export function useRoomSettings(): RoomSettingsState {
  return useContext(RoomSettingsContext);
}
