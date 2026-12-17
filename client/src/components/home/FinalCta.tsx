import { Blob } from "./Blob";
import { L } from "./looks";

export function FinalCta({ onStart }: { onStart: () => void }) {
  return (
    <section className="lp-final" aria-labelledby="final-title">
      <div className="lp-wrap lp-final-inner">
        <Blob look={L.maya} size={72} className="lp-deco" style={{ left: "3%", top: "10%" }} />
        <Blob look={L.dev} size={60} delay={1} className="lp-deco" style={{ right: "4%", top: "6%" }} />
        <Blob look={L.sam} size={52} delay={1.6} className="lp-deco" style={{ right: "14%", bottom: "0%" }} />
        <h2 id="final-title" className="lp-h2 reveal">
          Start a huddle
        </h2>
        <button
          type="button"
          className="lp-btn lp-btn-primary reveal"
          onClick={onStart}
        >
          Create a room
        </button>
      </div>
    </section>
  );
}
