import { ModeDiagram } from "../ModeIcon";
import { Cell } from "./Cell";
import { MODES } from "./content";

export function ModesSection() {
  return (
    <section className="lp-section" aria-labelledby="modes-title">
      <div className="lp-wrap">
        <h2 id="modes-title" className="lp-h2 reveal">
          Pick how your room runs
        </h2>
        <div className="lp-grid lp-grid-modes">
          {MODES.map((m) => (
            <Cell key={m.mode}>
              <article className="lp-card lp-card-mode">
                <div className="lp-mode-art">
                  <ModeDiagram mode={m.mode} />
                </div>
                <h3>{m.title}</h3>
                <p>{m.body}</p>
                <p className="lp-best">
                  <strong>Best for:</strong> {m.best}
                </p>
              </article>
            </Cell>
          ))}
        </div>
      </div>
    </section>
  );
}
