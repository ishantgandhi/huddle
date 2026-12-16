import { Avatar } from "../avatar";
import type { Mode } from "../protocol";

// Avatar seats: 15 = crimson star (the host), others are teammates
const HOST = 15;
const KEY_GOLD = "#F5C542"; // first avatar color, so keys feel part of the palette

/** Small avatar-based mode icon for the header: one blob, the star host, or a group. */
export function ModeIcon({ mode, size = 38 }: { mode: Mode; size?: number }) {
  if (mode === "shared-key") {
    const s = Math.round(size * 0.65);
    return (
      <span className="mode-icon" aria-hidden="true">
        {[4, 2, 1].map((slot, i) => (
          <span
            key={slot}
            style={{ marginLeft: i === 0 ? 0 : -Math.round(s * 0.3) }}
          >
            <Avatar seed={`mode-${slot}`} slot={slot} size={s} />
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className="mode-icon" aria-hidden="true">
      <Avatar
        seed={`mode-${mode}`}
        slot={mode === "host-runs" ? HOST : 5}
        size={size}
      />
    </span>
  );
}

function Key({ size = 11 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={KEY_GOLD}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 2-9.6 9.6" />
      <path d="m15.5 7.5 3 3L22 7l-3-3" />
    </svg>
  );
}

function Link({ off }: { off?: boolean }) {
  return (
    <svg
      className={off ? "diagram-link-off" : "diagram-link"}
      width="12"
      height="6"
      viewBox="0 0 16 8"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={off ? "2 2.5" : undefined}
    >
      <path d={off ? "M1 4h14" : "M1 4h12M10.5 1.2 14 4l-3.5 2.8"} />
    </svg>
  );
}

/** Mini relation diagram: who holds a key and who can run, drawn with Huddle's characters. */
export function ModeDiagram({ mode }: { mode: Mode }) {
  const person = (slot: number, size = 20, faded = false) => (
    <span className={faded ? "diagram-faded" : "diagram-host"}>
      <Avatar seed={`mode-${slot}`} slot={slot} size={size} />
    </span>
  );

  return (
    <span className="mode-diagram" aria-hidden="true">
      {mode === "own-key" &&
        [4, 2, 1].map((slot) => (
          // everyone holds their own key
          <span key={slot} className="diagram-col">
            {person(slot)}
            <Key />
          </span>
        ))}

      {mode === "host-runs" && (
        <>
          <span className="diagram-host">
            <Avatar seed="mode-host" slot={HOST} size={24} />
            <span className="diagram-badge">
              <svg width="7" height="7" viewBox="0 0 8 8" fill="#22C55E">
                <path d="M1 0.5 7 4 1 7.5z" />
              </svg>
            </span>
          </span>
          <Link off />
          {person(4, 16, true)}
          {person(2, 16, true)}
        </>
      )}

      {mode === "shared-key" && (
        <>
          <span className="diagram-host">
            <Avatar seed="mode-host" slot={HOST} size={24} />
            <span className="diagram-badge">
              <Key size={9} />
            </span>
          </span>
          <Link />
          {person(4, 16)}
          {person(2, 16)}
        </>
      )}
    </span>
  );
}
