import { Cell } from "./Cell";
import { WHY } from "./content";

export function WhySection() {
  return (
    <section className="lp-section" aria-labelledby="why-title">
      <div className="lp-wrap">
        <h2 id="why-title" className="lp-h2 reveal">
          Why Huddle
        </h2>
        <div className="lp-grid lp-grid-why">
          {WHY.map((w) => (
            <Cell key={w.title} peek={{ ...w.peek, size: 54 }}>
              <article className="lp-card">
                <h3>{w.title}</h3>
                <p>{w.body}</p>
              </article>
            </Cell>
          ))}
        </div>
      </div>
    </section>
  );
}
