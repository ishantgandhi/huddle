import { memo, useEffect, useRef } from "react";
import { Avatar } from "../avatar";
import { MOCK_MESSAGES, MOCK_PEOPLE } from "../mock";
import type { RunStats, RunStatus } from "../types";
import { StatsChips } from "./StatsChips";

/** Chat transcript: mock history plus the live streaming reply. */
export const ChatTranscript = memo(function ChatTranscript({
  runStatus,
  busyNotice,
  runOutput,
  runStats,
}: {
  runStatus: RunStatus;
  busyNotice: string;
  runOutput: string;
  runStats: RunStats | null;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // True while the user is scrolled to the bottom; skip auto-scroll if they scrolled up
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [runOutput, runStatus]);

  /** Remember whether the user is still at the bottom after they scroll. */
  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 8;
  }

  const showLiveReply = runStatus === "running" || Boolean(runOutput);

  return (
    <div className="chat-scroll" ref={scrollRef} onScroll={onScroll}>
      <div className="chat-column">
        {MOCK_MESSAGES.map((msg) => {
          if (msg.role === "user") {
            const person = MOCK_PEOPLE.find((p) => p.id === msg.personId);
            return (
              <div key={msg.id} className="msg-user">
                <div className="msg-user-bubble">{msg.text}</div>
                <Avatar
                  seed={msg.personId}
                  size={22}
                  title={person?.name}
                  className="msg-avatar"
                />
              </div>
            );
          }
          return (
            <div key={msg.id} className="msg-assistant">
              <pre className="msg-assistant-body">{msg.text}</pre>
              {msg.stats && <StatsChips stats={msg.stats} />}
            </div>
          );
        })}

        {showLiveReply && (
          <div className="msg-assistant">
            <pre className="msg-assistant-body">{runOutput}</pre>
            {runStats && <StatsChips stats={runStats} />}
          </div>
        )}

        {busyNotice && <p className="busy-notice">{busyNotice}</p>}
      </div>
    </div>
  );
});
