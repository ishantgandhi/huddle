import type { RefObject } from "react";
import { Avatar } from "../avatar";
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
  runStatus: RunStatus;
  connStatus: ConnStatus;
  promptEmpty: boolean;
}) {
  return (
    <div className="composer-dock">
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
            <button
              type="button"
              className="btn-send"
              onClick={onRun}
              disabled={
                promptEmpty ||
                runStatus === "running" ||
                connStatus !== "connected"
              }
              aria-label={
                runStatus === "running"
                  ? "Running"
                  : promptEmpty
                    ? "Enter a prompt"
                    : apiKey
                      ? "Run"
                      : "Add key to run"
              }
              title={
                runStatus === "running"
                  ? "Running…"
                  : promptEmpty
                    ? "Enter a prompt"
                    : apiKey
                      ? "Run"
                      : "Add key to run"
              }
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
            </button>
          </div>
        </div>

        {apiKey && !showApiKeyPanel && (
          <p className="api-key-status">
            Using your key (...{apiKey.slice(-4)})
          </p>
        )}

        {showApiKeyPanel && (
          <div className="api-key-panel">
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
          </div>
        )}
      </div>
    </div>
  );
}
