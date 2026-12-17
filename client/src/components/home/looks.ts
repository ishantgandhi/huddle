import { AVATAR_COLORS } from "../../avatar";

/** Fixed seed + seat per character, so the page looks identical on every load. */
export type Look = { seed: string; slot: number };

export const L = {
  maya: { seed: "lp-maya", slot: 2 }, // pink flower
  dev: { seed: "lp-dev", slot: 4 }, // blue square
  sam: { seed: "lp-sam", slot: 6 }, // green bean
  nia: { seed: "lp-nia", slot: 1 }, // orange burst
  ivy: { seed: "lp-ivy", slot: 5 }, // teal arch
  zed: { seed: "lp-zed", slot: 3 }, // purple cloud
  rex: { seed: "lp-rex", slot: 15 }, // crimson star (the host)
  gus: { seed: "lp-gus", slot: 0 }, // gold blob
  pip: { seed: "lp-pip", slot: 10 }, // droplet
  bo: { seed: "lp-bo", slot: 8 }, // cyan triangle
  lou: { seed: "lp-lou", slot: 12 }, // violet heart
  kit: { seed: "lp-kit", slot: 17 }, // fuchsia pill
} satisfies Record<string, Look>;

export const color = (slot: number) => AVATAR_COLORS[slot]!;
