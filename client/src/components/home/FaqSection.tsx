import { useState } from "react";
import { FAQ } from "./content";

/** Accessible accordion: one button + one panel per question, one open at a time. */
function Faq() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="lp-faq">
      {FAQ.map((item, i) => {
        const isOpen = open === i;
        return (
          <div className="lp-faq-item reveal" key={item.q}>
            <h3>
              <button
                type="button"
                id={`faq-q-${i}`}
                aria-expanded={isOpen}
                aria-controls={`faq-a-${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
              >
                <span>{item.q}</span>
                <span className="lp-faq-mark" aria-hidden="true" />
              </button>
            </h3>
            <div
              id={`faq-a-${i}`}
              role="region"
              aria-labelledby={`faq-q-${i}`}
              hidden={!isOpen}
            >
              <p>{item.a}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function FaqSection() {
  return (
    <section className="lp-section" aria-labelledby="faq-title">
      <div className="lp-wrap lp-wrap-narrow">
        <h2 id="faq-title" className="lp-h2 reveal">
          Frequently asked questions
        </h2>
        <Faq />
      </div>
    </section>
  );
}
