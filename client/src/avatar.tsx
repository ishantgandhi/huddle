import { memo, type CSSProperties } from "react";

/** Bright flat palette for blob avatars and cursor colors. */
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
] as const;

/** FNV-1a style hash so the same seed always yields the same avatar. */
export function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777661);
  }
  return h >>> 0;
}

/** Solid fill color derived from a seed (same as the Avatar body). */
export function getAvatarColor(seed: string): string {
  const h = hashSeed(seed);
  return AVATAR_COLORS[h % AVATAR_COLORS.length]!;
}

type ShapeId =
  | "blob"
  | "burst"
  | "flower"
  | "cloud"
  | "square"
  | "arch"
  | "bean"
  | "diamond";

type EyeStyle = "round" | "tall" | "sleepy" | "angry";
type PupilDir = "left" | "right" | "up" | "down";

const SHAPES: ShapeId[] = [
  "blob",
  "burst",
  "flower",
  "cloud",
  "square",
  "arch",
  "bean",
  "diamond",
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
          d="M18 40c-6 0-10-4-10-9s4-9 10-9c1-7 7-12 14-12 6 0 11 3 13 8 2-1 4-1 6-1 7 0 12 5 12 11 0 1 0 2-1 3 4 1 7 5 7 9 0 6-5 10-11 10H18z"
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
  title?: string;
  className?: string;
};

/** Deterministic flat blob avatar as inline SVG. Scales cleanly via viewBox. */
export const Avatar = memo(function Avatar({
  seed,
  size,
  title,
  className,
}: AvatarProps) {
  const h = hashSeed(seed);
  const color = AVATAR_COLORS[h % AVATAR_COLORS.length]!;
  const shape = SHAPES[(h >>> 8) % SHAPES.length]!;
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
