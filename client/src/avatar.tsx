import { memo, type CSSProperties } from "react";

/** Matches the server room socket cap — one unique color+shape pair per seat. */
export const AVATAR_SLOT_COUNT = 20;

/** Twenty distinct fills; index i pairs with SHAPES[i]. */
export const AVATAR_COLORS = [
  "#F5C542", // gold
  "#FF8A3D", // orange
  "#FF6B9A", // pink
  "#A855F7", // purple
  "#3B82F6", // blue
  "#14B8A6", // teal
  "#22C55E", // green
  "#EF4444", // red
  "#06B6D4", // cyan
  "#EAB308", // yellow
  "#F97316", // deep orange
  "#EC4899", // rose
  "#8B5CF6", // violet
  "#0EA5E9", // sky
  "#10B981", // emerald
  "#F43F5E", // crimson
  "#84CC16", // lime
  "#D946EF", // fuchsia
  "#64748B", // slate
  "#0D9488", // dark teal
] as const;

/** FNV-1a style hash so the same seed always yields the same fallback slot. */
export function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777661);
  }
  return h >>> 0;
}

/** Preferred slot from seed, then next free so room peers never share color/shape. */
export function pickFreeAvatarSlot(
  seed: string,
  taken: Iterable<number>,
): number {
  const takenSet = taken instanceof Set ? taken : new Set(taken);
  const start = hashSeed(seed) % AVATAR_SLOT_COUNT;
  for (let i = 0; i < AVATAR_SLOT_COUNT; i++) {
    const slot = (start + i) % AVATAR_SLOT_COUNT;
    if (!takenSet.has(slot)) return slot;
  }
  return start;
}

/** Solid fill for cursors / awareness; pass slot when known. */
export function getAvatarColor(seed: string, slot?: number): string {
  const i =
    slot !== undefined
      ? ((slot % AVATAR_SLOT_COUNT) + AVATAR_SLOT_COUNT) % AVATAR_SLOT_COUNT
      : hashSeed(seed) % AVATAR_SLOT_COUNT;
  return AVATAR_COLORS[i]!;
}

type ShapeId =
  | "blob"
  | "burst"
  | "flower"
  | "cloud"
  | "square"
  | "arch"
  | "bean"
  | "diamond"
  | "triangle"
  | "hex"
  | "droplet"
  | "shield"
  | "heart"
  | "oval"
  | "crescent"
  | "star"
  | "penta"
  | "pill"
  | "clover"
  | "wave";

type EyeStyle = "round" | "tall" | "sleepy" | "angry";
type PupilDir = "left" | "right" | "up" | "down";

/** Twenty silhouettes — one per slot, paired with AVATAR_COLORS. */
const SHAPES: ShapeId[] = [
  "blob",
  "burst",
  "flower",
  "cloud",
  "square",
  "arch",
  "bean",
  "diamond",
  "triangle",
  "hex",
  "droplet",
  "shield",
  "heart",
  "oval",
  "crescent",
  "star",
  "penta",
  "pill",
  "clover",
  "wave",
];

const EYES: EyeStyle[] = ["round", "tall", "sleepy", "angry"];
const PUPILS: PupilDir[] = ["left", "right", "up", "down"];

/** Original silhouette paths in a 64×64 viewBox. */
function ShapePath({ shape, fill }: { shape: ShapeId; fill: string }) {
  switch (shape) {
    case "blob":
      return (
        <path
          fill={fill}
          d="M32 8c10 0 18 5 22 14 4 8 2 18-4 24-5 6-14 10-22 10s-17-4-22-10c-6-6-8-16-4-24C16 13 22 8 32 8z"
        />
      );
    case "burst":
      return (
        <path
          fill={fill}
          d="M32 4l5 14 14-5-5 14 14 5-14 5 5 14-14-5-5 14-5-14-14 5 5-14-14-5 14-5-5-14 14 5z"
        />
      );
    case "flower":
      return (
        <g fill={fill}>
          <circle cx="32" cy="18" r="10" />
          <circle cx="46" cy="26" r="10" />
          <circle cx="46" cy="42" r="10" />
          <circle cx="32" cy="50" r="10" />
          <circle cx="18" cy="42" r="10" />
          <circle cx="18" cy="26" r="10" />
          <circle cx="32" cy="34" r="12" />
        </g>
      );
    case "cloud":
      return (
        <path
          fill={fill}
          d="M18 50C12 50 8 45 8 38C8 30 12 22 18 22c1-7 7-12 14-12 6 0 11 3 13 8 2-1 4-1 6-1 7 0 12 5 12 11 0 1 0 2-1 3 4 1 7 5 7 9 0 6-5 10-11 10H18z"
        />
      );
    case "square":
      return (
        <rect fill={fill} x="10" y="10" width="44" height="44" rx="14" ry="14" />
      );
    case "arch":
      return (
        <path
          fill={fill}
          d="M12 52V30c0-11 9-20 20-20s20 9 20 20v22c0 2-2 4-4 4H16c-2 0-4-2-4-4z"
        />
      );
    case "bean":
      return (
        <path
          fill={fill}
          d="M20 14c10-8 28-6 32 8 4 14-4 28-16 34-12 6-26 0-30-12-4-12 4-24 14-30z"
        />
      );
    case "diamond":
      return (
        <path
          fill={fill}
          d="M32 6c4 8 14 14 22 18-6 6-10 16-10 26-8-2-16-2-24 0 0-10-4-20-10-26 8-4 18-10 22-18z"
        />
      );
    case "triangle":
      return (
        <path fill={fill} d="M32 8l22 44H10L32 8z" />
      );
    case "hex":
      return (
        <path
          fill={fill}
          d="M32 6l18 10v20L32 56 14 36V16L32 6z"
        />
      );
    case "droplet":
      return (
        <path
          fill={fill}
          d="M32 6c12 16 20 26 20 34a20 20 0 1 1-40 0c0-8 8-18 20-34z"
        />
      );
    case "shield":
      return (
        <path
          fill={fill}
          d="M32 6l20 8v18c0 14-8 24-20 28C20 56 12 46 12 32V14l20-8z"
        />
      );
    case "heart":
      return (
        <path
          fill={fill}
          d="M32 52S8 36 8 22c0-8 6-14 14-14 6 0 10 4 10 4s4-4 10-4c8 0 14 6 14 14 0 14-24 30-24 30z"
        />
      );
    case "oval":
      return <ellipse fill={fill} cx="32" cy="32" rx="18" ry="24" />;
    case "crescent":
      // Solid moon silhouette (evenodd arcs were vanishing on white)
      return (
        <path
          fill={fill}
          d="M40 10c-12 4-20 15-20 28s8 24 20 28c-18-2-30-16-30-28S22 12 40 10z"
        />
      );
    case "star":
      return (
        <path
          fill={fill}
          d="M32 6l5 16h17l-14 10 5 16-13-9-13 9 5-16L10 22h17z"
        />
      );
    case "penta":
      return (
        <path
          fill={fill}
          d="M32 6l18 13-7 21H21l-7-21L32 6z"
        />
      );
    case "pill":
      return (
        <rect fill={fill} x="16" y="8" width="32" height="48" rx="16" ry="16" />
      );
    case "clover":
      return (
        <g fill={fill}>
          <circle cx="32" cy="20" r="11" />
          <circle cx="20" cy="34" r="11" />
          <circle cx="44" cy="34" r="11" />
          <circle cx="32" cy="44" r="10" />
        </g>
      );
    case "wave":
      return (
        <path
          fill={fill}
          d="M8 28c6-14 14-18 24-14s16 2 24-6v36c-8 8-14 4-24 0S14 50 8 40V28z"
        />
      );
  }
}

function pupilOffset(dir: PupilDir): { dx: number; dy: number } {
  switch (dir) {
    case "left":
      return { dx: -2.2, dy: 0 };
    case "right":
      return { dx: 2.2, dy: 0 };
    case "up":
      return { dx: 0, dy: -2.2 };
    case "down":
      return { dx: 0, dy: 2.2 };
  }
}

/** Two eyes + pupils; style and glance come from the seed hash. */
function Eyes({
  style,
  glance,
}: {
  style: EyeStyle;
  glance: PupilDir;
}) {
  const left = { cx: 24, cy: 30 };
  const right = { cx: 40, cy: 30 };
  const { dx, dy } = pupilOffset(glance);

  const pupils = (
    <g className="avatar-pupils">
      {style === "sleepy" ? (
        <>
          <circle cx={left.cx + dx} cy={left.cy + 1 + dy} r="2.2" fill="#111" />
          <circle
            cx={right.cx + dx}
            cy={right.cy + 1 + dy}
            r="2.2"
            fill="#111"
          />
        </>
      ) : style === "tall" ? (
        <>
          <circle cx={left.cx + dx} cy={left.cy + dy} r="2.8" fill="#111" />
          <circle cx={right.cx + dx} cy={right.cy + dy} r="2.8" fill="#111" />
        </>
      ) : (
        <>
          <circle cx={left.cx + dx} cy={left.cy + dy} r="3.2" fill="#111" />
          <circle cx={right.cx + dx} cy={right.cy + dy} r="3.2" fill="#111" />
        </>
      )}
    </g>
  );

  if (style === "sleepy") {
    return (
      <g className="avatar-eyes">
        <path
          d="M16 30c2-6 10-6 14 0"
          fill="none"
          stroke="#111"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M34 30c2-6 10-6 14 0"
          fill="none"
          stroke="#111"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {pupils}
      </g>
    );
  }

  if (style === "angry") {
    return (
      <g className="avatar-eyes">
        <ellipse cx={left.cx} cy={left.cy} rx="7" ry="7.5" fill="#fff" />
        <ellipse cx={right.cx} cy={right.cy} rx="7" ry="7.5" fill="#fff" />
        {pupils}
        <path
          d="M15 22l14 4"
          stroke="#111"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M49 22l-14 4"
          stroke="#111"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
    );
  }

  if (style === "tall") {
    return (
      <g className="avatar-eyes">
        <ellipse cx={left.cx} cy={left.cy} rx="5.5" ry="9" fill="#fff" />
        <ellipse cx={right.cx} cy={right.cy} rx="5.5" ry="9" fill="#fff" />
        {pupils}
      </g>
    );
  }

  // round
  return (
    <g className="avatar-eyes">
      <circle cx={left.cx} cy={left.cy} r="7.5" fill="#fff" />
      <circle cx={right.cx} cy={right.cy} r="7.5" fill="#fff" />
      {pupils}
    </g>
  );
}

type AvatarProps = {
  seed: string;
  size: number;
  /** Room seat 0–19; when set, color and shape are unique among peers. */
  slot?: number;
  title?: string;
  className?: string;
};

/** Flat blob avatar; slot pairs a unique color with a unique shape. */
export const Avatar = memo(function Avatar({
  seed,
  size,
  slot,
  title,
  className,
}: AvatarProps) {
  const h = hashSeed(seed);
  const seat =
    slot !== undefined
      ? ((slot % AVATAR_SLOT_COUNT) + AVATAR_SLOT_COUNT) % AVATAR_SLOT_COUNT
      : h % AVATAR_SLOT_COUNT;
  const color = AVATAR_COLORS[seat]!;
  const shape = SHAPES[seat]!;
  const eyeStyle = EYES[(h >>> 16) % EYES.length]!;
  const glance = PUPILS[(h >>> 24) % PUPILS.length]!;
  // Per-seed timing so a stack of avatars doesn't bob in unison
  const bobDur = 2.2 + ((h >>> 3) % 10) * 0.12;
  const bobDelay = ((h >>> 5) % 100) / 100;
  const blinkDur = 3.6 + ((h >>> 7) % 12) * 0.2;
  const blinkDelay = ((h >>> 9) % 100) / 50;
  const glanceDur = 4.5 + ((h >>> 11) % 8) * 0.25;
  const glanceDelay = ((h >>> 13) % 80) / 100;
  const wobble = ((h >>> 15) % 2 === 0 ? 1 : -1) as 1 | -1;

  return (
    <svg
      className={className ? `avatar-svg ${className}` : "avatar-svg"}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title ?? "Avatar"}
      style={
        {
          "--avatar-bob-dur": `${bobDur}s`,
          "--avatar-bob-delay": `${bobDelay}s`,
          "--avatar-blink-dur": `${blinkDur}s`,
          "--avatar-blink-delay": `${blinkDelay}s`,
          "--avatar-glance-dur": `${glanceDur}s`,
          "--avatar-glance-delay": `${glanceDelay}s`,
          "--avatar-wobble": wobble,
        } as CSSProperties
      }
    >
      {title ? <title>{title}</title> : null}
      <g className="avatar-body">
        <ShapePath shape={shape} fill={color} />
        <Eyes style={eyeStyle} glance={glance} />
      </g>
    </svg>
  );
});
