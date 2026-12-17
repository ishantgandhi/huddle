import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { useReducedMotion } from "framer-motion";
import type {
  AnimationDocument,
  PlayerAssetLoaders,
} from "@clayzo/webgl-player";
import type { ClayzoPlayerProps } from "@clayzo/webgl-player/react";

const BUNDLE_URL = "/huddle.clayzo";
const VIDEO_URL = "/huddle.mp4";
const POSTER_URL = "/huddle-poster.jpg";
/** Reveal/play from the start. Mid-clip poster is only a static still (loading / reduced motion). */
const POSTER_TICK = 0;

type PlayerComponent = ComponentType<ClayzoPlayerProps>;

type ReadyBundle = {
  document: AnimationDocument;
  loaders: PlayerAssetLoaders;
};

function hasWebGL2(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

function PosterFrame() {
  return (
    <img
      className="lp-anim-media"
      src={POSTER_URL}
      alt=""
      width={1280}
      height={720}
      decoding="async"
    />
  );
}

function VideoFallback() {
  return (
    <video
      className="lp-anim-media"
      src={VIDEO_URL}
      poster={POSTER_URL}
      autoPlay
      loop
      muted
      playsInline
      width={1280}
      height={720}
    />
  );
}

/** Landing hero media: Clayzo when possible, MP4 / poster otherwise. */
export function HeroAnimation() {
  const reduceMotion = useReducedMotion();
  const [Player, setPlayer] = useState<PlayerComponent | null>(null);
  const [bundle, setBundle] = useState<ReadyBundle | null>(null);
  const [useVideo, setUseVideo] = useState(false);

  const onPlayerError = useCallback(() => {
    setUseVideo(true);
  }, []);

  useEffect(() => {
    if (reduceMotion) return;

    let cancelled = false;

    async function loadPlayer() {
      if (!hasWebGL2()) {
        if (!cancelled) setUseVideo(true);
        return;
      }

      try {
        const [
          { readClayzoBundle },
          { registerFont, checkCoverage },
          { ClayzoPlayer },
        ] = await Promise.all([
          import("@clayzo/animation/bundle"),
          import("@clayzo/webgl-player"),
          import("@clayzo/webgl-player/react"),
        ]);

        const response = await fetch(BUNDLE_URL);
        if (!response.ok) throw new Error(`bundle ${response.status}`);
        const bytes = new Uint8Array(await response.arrayBuffer());
        const loaded = await readClayzoBundle(bytes);

        const loaders: PlayerAssetLoaders = {
          imageAssetLoader: loaded.imageAssetLoader,
          fontAssetLoader: loaded.fontAssetLoader,
          familyFontLoader: loaded.familyFontLoader,
          audioAssetLoader: loaded.audioAssetLoader,
          videoAssetLoader: loaded.videoAssetLoader,
        };

        for (const asset of Object.values(loaded.document.assets ?? {})) {
          if (asset.type !== "font") continue;
          const fontBytes = await loaded.fontAssetLoader(asset);
          if (fontBytes) await registerFont(asset.id, fontBytes);
        }

        const coverage = await checkCoverage(loaded.document, loaders);
        if (!coverage.supported) {
          if (!cancelled) setUseVideo(true);
          return;
        }

        if (cancelled) return;
        setBundle({ document: loaded.document, loaders });
        setPlayer(() => ClayzoPlayer);
      } catch {
        if (!cancelled) setUseVideo(true);
      }
    }

    // Let the hero copy / CTA paint first, then pull in the player chunk.
    const run =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(() => void loadPlayer(), { timeout: 500 })
        : window.setTimeout(() => void loadPlayer(), 0);

    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(run as number);
      } else {
        window.clearTimeout(run as number);
      }
    };
  }, [reduceMotion]);

  const options = useMemo(
    () =>
      bundle
        ? {
            loop: true,
            loaders: bundle.loaders,
          }
        : undefined,
    [bundle],
  );

  let media: ReactNode;
  if (reduceMotion) {
    media = <PosterFrame />;
  } else if (useVideo) {
    media = <VideoFallback />;
  } else if (Player && bundle && options) {
    media = (
      <Player
        className="lp-anim-player"
        document={bundle.document}
        options={options}
        poster={<PosterFrame />}
        posterTick={POSTER_TICK}
        fallback={<VideoFallback />}
        onPlayerError={onPlayerError}
        decorative
        autoplay
      />
    );
  } else {
    media = <PosterFrame />;
  }

  return (
    <div className="lp-anim" aria-hidden>
      {media}
    </div>
  );
}
