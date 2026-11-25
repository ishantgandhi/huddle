import { useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { EditorState } from "@codemirror/state";
import { EditorView, basicSetup } from "codemirror";
import { yCollab } from "y-codemirror.next";
import "./App.css";

const NAMES = [
  "Ada",
  "Byron",
  "Curie",
  "Dijkstra",
  "Euler",
  "Feynman",
  "Gauss",
  "Hopper",
];

const COLORS = [
  "#e06c75",
  "#e5c07b",
  "#98c379",
  "#56b6c2",
  "#61afef",
  "#c678dd",
  "#d19a66",
  "#56b6c2",
];

type LocalUser = { name: string; color: string };
type PresenceUser = { clientId: number; name: string; color: string };
type ConnStatus = "connected" | "connecting" | "disconnected";

function setRoomInUrl(roomId: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("room", roomId);
  window.history.replaceState(null, "", url);
}

function getOrCreateRoomId() {
  const existing = new URLSearchParams(window.location.search)
    .get("room")
    ?.trim();
  if (existing) return existing;

  const roomId = crypto.randomUUID();
  setRoomInUrl(roomId);
  return roomId;
}

function pickLocalUser(): LocalUser {
  const base = NAMES[Math.floor(Math.random() * NAMES.length)]!;
  const name = `${base}-${Math.floor(Math.random() * 90 + 10)}`;
  const color = COLORS[Math.floor(Math.random() * COLORS.length)]!;
  return { name, color };
}

function App() {
  const parentRef = useRef<HTMLDivElement>(null);
  const [health, setHealth] = useState<"checking" | "connected" | "offline">(
    "checking",
  );
  const [connStatus, setConnStatus] = useState<ConnStatus>("connecting");
  const [room, setRoom] = useState(getOrCreateRoomId);
  const [localUser] = useState(pickLocalUser);
  const [here, setHere] = useState<PresenceUser[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("https://localhost:1234/health")
      .then((res) => {
        if (!res.ok) throw new Error("bad response");
        return res.json();
      })
      .then((data) => {
        setHealth(data?.ok === true ? "connected" : "offline");
      })
      .catch(() => setHealth("offline"));
  }, []);

  useEffect(() => {
    const parent = parentRef.current;
    if (!parent) return;

    setConnStatus("connecting");

    const ydoc = new Y.Doc();
    const ytext = ydoc.getText("codemirror");
    const provider = new WebsocketProvider(
      "wss://localhost:1234",
      room,
      ydoc,
    );

    const onStatus = ({ status }: { status: ConnStatus }) => {
      setConnStatus(status);
    };
    provider.on("status", onStatus);

    provider.awareness.setLocalStateField("user", {
      name: localUser.name,
      color: localUser.color,
    });

    const syncHere = () => {
      const users: PresenceUser[] = [];
      for (const [clientId, state] of provider.awareness.getStates()) {
        const user = state.user as { name?: string; color?: string } | undefined;
        if (user?.name && user?.color) {
          users.push({ clientId, name: user.name, color: user.color });
        }
      }
      setHere(users);
    };

    provider.awareness.on("change", syncHere);
    syncHere();

    const state = EditorState.create({
      doc: ytext.toString(),
      extensions: [basicSetup, yCollab(ytext, provider.awareness)],
    });

    const view = new EditorView({ state, parent });

    return () => {
      provider.off("status", onStatus);
      provider.awareness.off("change", syncHere);
      view.destroy();
      provider.destroy();
      ydoc.destroy();
    };
  }, [room, localUser]);

  async function copyLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  function newRoom() {
    const roomId = crypto.randomUUID();
    setRoomInUrl(roomId);
    setRoom(roomId); // effect cleanup disconnects the old provider
    setHere([]);
  }

  return (
    <main>
      <h1>Huddle</h1>
      <p className="meta">
        <span className={`conn-dot conn-${connStatus}`} title={connStatus} />
        <span>{connStatus}</span>
        {" · "}
        {health === "checking" && "checking server…"}
        {health === "connected" && "server ok"}
        {health === "offline" && "server offline"}
        {" · "}
        room: {room}
        {" · "}
        you: {localUser.name}
      </p>

      <div className="actions">
        <button type="button" onClick={copyLink}>
          {copied ? "Copied" : "Copy link"}
        </button>
        <button type="button" onClick={newRoom}>
          New room
        </button>
      </div>

      <div className="here">
        {here.map((user) => (
          <span
            key={user.clientId}
            className="badge"
            style={{ background: user.color }}
          >
            {user.name}
          </span>
        ))}
      </div>

      <div ref={parentRef} className="editor" />
    </main>
  );
}

export default App;
