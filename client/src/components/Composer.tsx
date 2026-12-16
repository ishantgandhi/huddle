import { useState, type RefObject } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Avatar } from "../avatar";
import { useRoomSettings } from "../roomSettings";
import type { ConnStatus, PresencePerson, RunStatus } from "../types";

/** Presence row, shared editor mount point, API key controls, and send. */
export function Composer({
  people,
  editorRef,
  apiKey,
  apiKeyDraft,
  setApiKeyDraft,
  showApiKeyPanel,
  setShowApiKeyPanel,
  onSaveApiKey,
  onRemoveApiKey,
  onRun,
  sharedKeyActive,
  onShareKey,
  runStatus,
  connStatus,
  promptEmpty,
}: {
  people: PresencePerson[];
  editorRef: RefObject<HTMLDivElement | null>;
  apiKey: string;
  apiKeyDraft: string;
  setApiKeyDraft: (value: string) => void;
  showApiKeyPanel: boolean;
  setShowApiKeyPanel: (value: boolean | ((open: boolean) => boolean)) => void;
  onSaveApiKey: () => void;
  onRemoveApiKey: () => void;
  onRun: () => void;
  sharedKeyActive: boolean;
  onShareKey: (key: string | null) => void;
  runStatus: RunStatus;
  connStatus: ConnStatus;
  promptEmpty: boolean;
}) {
  const reduce = useReducedMotion();
  const { mode, isHost } = useRoomSettings();
  // Key to share lives only in this state; cleared as soon as it's sent
  const [shareDraft, setShareDraft] = useState("");
  // In shared-key rooms guests never supply a key
  const sharedGuest = mode === "shared-key" && !isHost;
  const canRun =
    !promptEmpty && runStatus !== "running" && connStatus === "connected";

  return (
    <motion.div
      className="composer-dock"
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="composer-inner">
        <div className="presence-row" aria-hidden={people.length === 0}>
          {people.map((person) => (
            <Avatar
              key={person.userId}
              seed={person.userId}
              slot={person.avatarSlot}
              size={22}
              title={person.name}
              className="presence-avatar"
            />
          ))}
        </div>

        <div className="composer">
          <div ref={editorRef} className="composer-editor" />
          <div className="composer-actions">
            {!sharedGuest && (
              <button
                type="button"
                className="btn-api-key"
                onClick={() => {
                  setApiKeyDraft(apiKey);
                  setShowApiKeyPanel((open) => !open);
                }}
              >
                API key
              </button>
            )}
            <motion.button
              type="button"
              className="btn-send"
              onClick={onRun}
              disabled={!canRun}
              aria-label={
                runStatus === "running"
                  ? "Running"
                  : promptEmpty
                    ? "Enter a prompt"
                    : apiKey || sharedGuest
                      ? "Run"
                      : "Add key to run"
              }
              title={
                runStatus === "running"
                  ? "Running…"
                  : promptEmpty
                    ? "Enter a prompt"
                    : apiKey || sharedGuest
                      ? "Run"
                      : "Add key to run"
              }
              whileHover={
                reduce || !canRun ? undefined : { scale: 1.06 }
              }
              whileTap={reduce || !canRun ? undefined : { scale: 0.94 }}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M5 12h12M13 6l6 6-6 6"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </motion.button>
          </div>
        </div>

        {apiKey && !showApiKeyPanel && !sharedGuest && (
          <p className="api-key-status">
            Using your key (...{apiKey.slice(-4)})
          </p>
        )}

        {isHost && mode === "shared-key" && (
          <div className="api-key-panel">
            <input
              type="password"
              value={shareDraft}
              onChange={(e) => setShareDraft(e.target.value)}
              placeholder="Key to share with the room"
              autoComplete="off"
            />
            <button
              type="button"
              disabled={!shareDraft.trim()}
              onClick={() => {
                onShareKey(shareDraft.trim());
                setShareDraft("");
              }}
            >
              Share my key
            </button>
            {sharedKeyActive && (
              <button type="button" onClick={() => onShareKey(null)}>
                Stop sharing
              </button>
            )}
          </div>
        )}
        {sharedKeyActive && <p className="api-key-status">Host key active</p>}

        <AnimatePresence>
          {showApiKeyPanel && !sharedGuest && (
            <motion.div
              className="api-key-panel"
              initial={reduce ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reduce ? undefined : { opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
            >
              <input
                type="password"
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="Paste API key"
                autoComplete="off"
              />
              <button type="button" onClick={onSaveApiKey}>
                Save
              </button>
              <button type="button" onClick={onRemoveApiKey}>
                Remove
              </button>
              <p className="api-key-note">
                The key stays in this tab and is only sent to the server for your
                own runs.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
