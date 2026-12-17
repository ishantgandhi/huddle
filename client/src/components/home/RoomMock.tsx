import type { CSSProperties } from "react";
import { Avatar } from "../../avatar";
import { color, L } from "./looks";

/** A named live cursor inside the mock prompt. */
function Cursor({ name, slot }: { name: string; slot: number }) {
  return (
    <span className="lp-cursor" style={{ "--c": color(slot) } as CSSProperties}>
      <span className="lp-cursor-tag">{name}</span>
    </span>
  );
}

/** Static HTML/CSS mock of a room: header, shared prompt with cursors, mid-stream reply. */
export function RoomMock() {
  return (
    <div
      className="lp-mock"
      role="img"
      aria-label="Preview of a Huddle room: three people edit one prompt with live cursors while an AI answer streams in."
    >
      <div className="lp-mock-bar">
        <span className="lp-mock-title">Friday prompt jam</span>
        <span className="lp-stack">
          {[L.maya, L.dev, L.sam].map((l) => (
            <Avatar key={l.seed} seed={l.seed} slot={l.slot} size={30} />
          ))}
          <span className="lp-stack-more">+2</span>
        </span>
      </div>

      <div className="lp-mock-prompt">
        <span className="lp-mock-label">Shared prompt</span>
        <p>
          Write a friendly launch email for our new study app.
          <Cursor name="Maya" slot={2} /> Keep it short and mention the
          <Cursor name="Dev" slot={4} /> free trial.
        </p>
      </div>

      <div className="lp-mock-reply">
        <div className="lp-mock-reply-head">
          <Avatar seed={L.rex.seed} slot={L.rex.slot} size={26} />
          <span className="lp-mock-label">AI answer</span>
          <span className="lp-streaming">
            <i /> Streaming
          </span>
        </div>
        <p>
          <strong>Subject: Study smarter, together</strong>
          <br />
          Hi everyone, we&apos;re excited to share Cram, a study app that lets
          your whole group review in one place. Here&apos;s what you get
          <span className="lp-caret" />
        </p>
      </div>
    </div>
  );
}
