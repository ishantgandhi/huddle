/** Custom y-websocket message type bytes (must match the server). */

export const MSG_RUN = 4;
export const MSG_RUN_EVENT = 5;
export const MSG_HELLO = 6;
export const MSG_ROOM_EVENT = 7;
export const MSG_SHARE_KEY = 8;
export const MSG_LOCK = 9;

export const MODES = ["host-runs", "shared-key", "own-key"] as const;
export type Mode = (typeof MODES)[number];

/** Copy for each mode: picker title + one-liner in the create modal, short label in the header. */
export const MODE_OPTIONS: {
  value: Mode;
  title: string;
  desc: string;
  short: string;
}[] = [
  {
    value: "own-key",
    title: "Everyone brings their own key",
    desc: "Each person pastes their own API key to run.",
    short: "Own keys",
  },
  {
    value: "host-runs",
    title: "Only I can run",
    desc: "Others can edit the prompt, only you can press Run.",
    short: "Host runs",
  },
  {
    value: "shared-key",
    title: "Everyone runs on my key",
    desc: "You share one key and anyone in the room can run.",
    short: "Shared key",
  },
];
