/** Custom y-websocket message type bytes (must match the server). */

export const MSG_RUN = 4;
export const MSG_RUN_EVENT = 5;
export const MSG_HELLO = 6;
export const MSG_ROOM_EVENT = 7;
export const MSG_SHARE_KEY = 8;

export const MODES = ["host-runs", "shared-key", "own-key"] as const;
export type Mode = (typeof MODES)[number];

/** Mode sent with hello only when creating a room (picker comes later). */
export const CREATE_ROOM_MODE: Mode = "own-key";
