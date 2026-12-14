import { createRoot } from "react-dom/client";
import { Avatar } from "../avatar";
import "../App.css";

/**
 * Change a seed to swap which blob character appears.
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

const assetCss = `
  html, body, #root {
    margin: 0;
    padding: 0;
    width: auto;
    height: auto;
    overflow: hidden;
    background: #ffffff;
  }
  #banner {
    position: relative;
    width: 1200px;
    height: 630px;
    background: #ffffff;
    overflow: hidden;
  }
  #banner .wordmark {
    position: absolute;
    left: 50%;
    top: 42%;
    transform: translate(-50%, -50%);
    margin: 0;
    font-family: Schoolbell, cursive;
    font-size: 180px;
    font-weight: 400;
    line-height: 1;
    color: #1a1a1a;
    z-index: 2;
    pointer-events: none;
    white-space: nowrap;
  }
  #banner .tagline {
    position: absolute;
    left: 50%;
    top: 58%;
    transform: translate(-50%, -50%);
    margin: 0;
    font-family: Inter, system-ui, sans-serif;
    font-size: 40px;
    font-weight: 500;
    color: #6b7280;
    z-index: 2;
    pointer-events: none;
    white-space: nowrap;
  }
  #banner .float {
    position: absolute;
    z-index: 1;
  }
  #icon {
    position: relative;
    width: 512px;
    height: 512px;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
`;

/** Loose ring of avatars around the wordmark; sizes/rotations keep text clear. */
const BANNER_AVATARS: {
  seed: string;
  size: number;
  left: number;
  top: number;
  rotate: number;
}[] = [
  { seed: SEEDS[0], size: 180, left: -40, top: 40, rotate: -12 },
  { seed: SEEDS[1], size: 140, left: 980, top: -30, rotate: 14 },
  { seed: SEEDS[2], size: 200, left: 1020, top: 380, rotate: -8 },
  { seed: SEEDS[3], size: 120, left: -20, top: 420, rotate: 10 },
  { seed: SEEDS[4], size: 160, left: 160, top: -50, rotate: -6 },
  { seed: SEEDS[5], size: 110, left: 900, top: 480, rotate: 16 },
  { seed: SEEDS[6], size: 90, left: 40, top: 250, rotate: -18 },
];

function BannerAsset() {
  return (
    <div id="banner">
      {BANNER_AVATARS.map((a) => (
        <div
          key={a.seed}
          className="float"
          style={{
            left: a.left,
            top: a.top,
            transform: `rotate(${a.rotate}deg)`,
          }}
        >
          <Avatar seed={a.seed} size={a.size} />
        </div>
      ))}
      <h1 className="wordmark">Huddle</h1>
      <p className="tagline">Prompt together, live.</p>
    </div>
  );
}

function IconAsset() {
  // 12% padding each side → 76% of 512
  const size = Math.round(512 * 0.76);
  return (
    <div id="icon">
      <Avatar seed={ICON_SEED} size={size} />
    </div>
  );
}

/** Mount a capture-ready banner or icon page (dev only). */
export function renderLinkPreviewAsset(kind: "banner" | "icon") {
  const style = document.createElement("style");
  style.textContent = assetCss;
  document.head.appendChild(style);

  const root = document.getElementById("root");
  if (!root) return;
  createRoot(root).render(
    kind === "banner" ? <BannerAsset /> : <IconAsset />,
  );
}
