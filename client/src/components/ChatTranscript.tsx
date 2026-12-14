import { memo, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
  const reduce = useReducedMotion();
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

  const enter = reduce
    ? undefined
    : { opacity: 0, y: 10, scale: 0.98 };
  const settled = { opacity: 1, y: 0, scale: 1 };

  return (
    <div className="chat-scroll" ref={scrollRef} onScroll={onScroll}>
      <div className="chat-column">
        <AnimatePresence initial={false}>
          {messages.map((msg) => {
            if (msg.role === "user") {
              return (
                <motion.div
                  key={msg.id}
                  className="msg-user"
                  initial={enter}
                  animate={settled}
                  transition={{ type: "spring", stiffness: 420, damping: 28 }}
                >
                  <div className="msg-user-bubble">{msg.text}</div>
                  <Avatar
                    seed={msg.senderId}
                    slot={avatarSlots.get(msg.senderId)}
                    size={22}
                    title={msg.senderName}
                    className="msg-avatar"
                  />
                </motion.div>
              );
            }
            return (
              <motion.div
                key={msg.id}
                className="msg-assistant"
                initial={enter}
                animate={settled}
                transition={{ type: "spring", stiffness: 420, damping: 28 }}
              >
                <pre className="msg-assistant-body">{msg.text}</pre>
                {msg.stats && <StatsChips stats={msg.stats} />}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {showLiveReply && (
          <motion.div
            className="msg-assistant"
            initial={enter}
            animate={settled}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
          >
            <pre className="msg-assistant-body">{runOutput}</pre>
            {runStats && <StatsChips stats={runStats} />}
          </motion.div>
        )}

        {busyNotice && (
          <motion.p
            className="busy-notice"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {busyNotice}
          </motion.p>
        )}
      </div>
    </div>
  );
});
