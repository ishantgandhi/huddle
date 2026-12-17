import { Cell } from "./Cell";
import { ROADMAP } from "./content";

export function RoadmapSection() {
  return (
    <section className="lp-section" aria-labelledby="road-title">
      <div className="lp-wrap">
        <h2 id="road-title" className="lp-h2 reveal">
          On the roadmap
        </h2>
        <div className="lp-grid lp-grid-road">
          {ROADMAP.map((r) => (
            <Cell key={r.title}>
              <article className="lp-card lp-card-road">
                <span className="lp-tag">Coming soon</span>
                <h3>{r.title}</h3>
                <p>{r.body}</p>
              </article>
            </Cell>
          ))}
        </div>
      </div>
    </section>
  );
}
