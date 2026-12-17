import type { MouseEvent } from "react";
import { useReducedMotion } from "framer-motion";
import { Blob } from "./Blob";
import { HeroAnimation } from "./HeroAnimation";
import { L } from "./looks";
import { RoomMock } from "./RoomMock";

function scrollToHow(e: MouseEvent) {
  e.preventDefault();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document
    .getElementById("how-it-works")
    ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

export function Hero({ onStart }: { onStart: () => void }) {
  const reduceMotion = useReducedMotion();

  return (
    <section className="lp-hero" aria-labelledby="hero-title">
      <div className="lp-wrap">
        <Blob
          look={L.rex}
          size={80}
          className="lp-deco lp-deco-wide"
          style={{ left: "2%", top: "1rem" }}
        />
        <Blob
          look={L.pip}
          size={52}
          delay={1.2}
          className="lp-deco lp-deco-wide"
          style={{ left: "8%", top: "11rem" }}
        />
        <Blob
          look={L.bo}
          size={72}
          delay={0.6}
          className="lp-deco lp-deco-wide"
          style={{ right: "2%", top: "0.75rem" }}
        />
        <Blob
          look={L.nia}
          size={56}
          delay={1.8}
          className="lp-deco lp-deco-wide"
          style={{ right: "7%", top: "11.5rem" }}
        />

        <div className="lp-hero-top">
          <h1 id="hero-title" className="lp-h1">
            Write prompts together, in real time.
          </h1>
          <p className="lp-lead">
            Share a link. Everyone edits one prompt, sees each
            other&apos;s cursors, and watches the same AI answer stream in at
            once.
          </p>
          <div className="lp-actions">
            <button
              type="button"
              className="lp-btn lp-btn-primary"
              onClick={onStart}
            >
              Create a room
            </button>
            <a className="lp-link" href="#how-it-works" onClick={scrollToHow}>
              How it works
            </a>
          </div>
        </div>

        {reduceMotion ? (
          <div className="lp-mock-wrap">
            <Blob
              look={L.zed}
              size={64}
              delay={0.4}
              className="lp-peek lp-peek-right"
            />
            <Blob
              look={L.ivy}
              size={56}
              delay={1.4}
              className="lp-peek lp-peek-left"
            />
            <RoomMock />
          </div>
        ) : (
          <div className="lp-anim-wrap">
            <Blob
              look={L.zed}
              size={56}
              delay={0.4}
              className="lp-peek lp-peek-right"
            />
            <Blob
              look={L.ivy}
              size={48}
              delay={1.4}
              className="lp-peek lp-peek-left"
            />
            <HeroAnimation />
          </div>
        )}
      </div>
    </section>
  );
}
