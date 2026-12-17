import { Avatar } from "../../avatar";
import { L } from "./looks";

export function TrustStrip() {
  return (
    <section className="lp-trust-section" aria-label="Privacy">
      <div className="lp-wrap">
        <p className="lp-trust reveal">
          <Avatar seed={L.kit.seed} slot={L.kit.slot} size={28} />
          <span>
            Your API key is never saved to the database or the chat. It&apos;s
            only held in memory, and never written to disk.
          </span>
        </p>
      </div>
    </section>
  );
}
