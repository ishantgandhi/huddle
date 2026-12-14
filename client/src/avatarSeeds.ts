/**
 * Shared blob seeds for banner, icon, and home.
 * Includes all 4 eye styles (round / tall / sleepy / angry) plus mixed colors.
 */
export const SEEDS = [
  "hive-1", // round eyes — crimson star
  "orbit-0", // tall eyes — green bean
  "glow-1", // sleepy eyes — pink flower
  "nook-0", // angry eyes — yellow hex
  "arc-0", // sleepy — gold blob
  "beam-0", // tall — rose shield
  "coil-0", // angry — fuchsia pill
] as const;

/** Seed used by the icon asset — change this to restyle the icon. */
export const ICON_SEED = "bloom-2"; // pink flower, round eyes
