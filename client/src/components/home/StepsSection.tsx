import type { CSSProperties } from "react";
import { STEPS } from "./content";
import { color } from "./looks";

export function StepsSection() {
  return (
    <section
      id="how-it-works"
      className="lp-section"
      aria-labelledby="how-title"
    >
      <div className="lp-wrap">
        <h2 id="how-title" className="lp-h2 reveal">
          How it works
        </h2>
        <ol className="lp-steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="lp-step reveal">
              <span
                className="lp-step-n"
                style={{ "--c": color(s.slot) } as CSSProperties}
              >
                {i + 1}
              </span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
