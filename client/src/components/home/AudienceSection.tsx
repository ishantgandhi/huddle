import { Blob } from "./Blob";
import { Cell } from "./Cell";
import { AUDIENCE } from "./content";

export function AudienceSection() {
  return (
    <section className="lp-section" aria-labelledby="who-title">
      <div className="lp-wrap">
        <h2 id="who-title" className="lp-h2 reveal">
          Who it&apos;s for
        </h2>
        <div className="lp-grid lp-grid-who">
          {AUDIENCE.map((a) => (
            <Cell key={a.title}>
              <article className="lp-card lp-card-small">
                <Blob look={a.look} size={40} className="lp-inline" />
                <h3>{a.title}</h3>
                <p>{a.body}</p>
              </article>
            </Cell>
          ))}
        </div>
      </div>
    </section>
  );
}
