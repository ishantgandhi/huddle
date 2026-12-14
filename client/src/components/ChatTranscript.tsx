import { memo, useEffect, useRef } from "react";
import { Avatar } from "../avatar";
import type { ChatMessage, RunStats, RunStatus } from "../types";
import { StatsChips } from "./StatsChips";

/** Shared message history plus the in-flight streaming reply (hidden once saved). */
export const ChatTranscript = memo(function ChatTranscript({
  messages,
  runStatus,
  busyNotice,
  runOutput,
  runStats,
  activeRunId,
  avatarSlots,
}: {
  messages: ChatMessage[];
  runStatus: RunStatus;
  busyNotice: string;
  runOutput: string;
  runStats: RunStats | null;
  activeRunId: string | null;
  /** Live seats for people still in the room (history falls back to seed). */
  avatarSlots: Map<string, number>;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // True while the user is scrolled to the bottom; skip auto-scroll if they scrolled up
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [runOutput, runStatus, messages]);

  /** Remember whether the user is still at the bottom after they scroll. */
  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 8;
  }

  const savedLiveReply =
    activeRunId != null &&
    messages.some(
      (m) => m.role === "assistant" && m.runId === activeRunId,
    );
  const showLiveReply =
    !savedLiveReply &&
    (runStatus === "running" || Boolean(runOutput));

  return (
    <div className="chat-scroll" ref={scrollRef} onScroll={onScroll}>
      <div className="chat-column">
        {messages.map((msg) => {
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="msg-user">
                <div className="msg-user-bubble">{msg.text}</div>
                <Avatar
                  seed={msg.senderId}
                  slot={avatarSlots.get(msg.senderId)}
                  size={22}
                  title={msg.senderName}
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
