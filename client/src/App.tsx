import { useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { EditorState } from "@codemirror/state";
import { EditorView, basicSetup } from "codemirror";
import { yCollab } from "y-codemirror.next";
import "./App.css";

const DEFAULT_ROOM = "demo";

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

function getRoomFromUrl() {
  return (
    new URLSearchParams(window.location.search).get("room")?.trim() ||
    DEFAULT_ROOM
  );
}

function pickLocalUser(): LocalUser {
  const base = NAMES[Math.floor(Math.random() * NAMES.length)]!;
  // Suffix so two tabs rarely look like the same person
  const name = `${base}-${Math.floor(Math.random() * 90 + 10)}`;
  const color = COLORS[Math.floor(Math.random() * COLORS.length)]!;
  return { name, color };
}

function App() {
  const parentRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"checking" | "connected" | "offline">(
    "checking",
  );
  const [room] = useState(getRoomFromUrl);
  // Pick once per tab so React re-renders don't change identity
  const [localUser] = useState(pickLocalUser);
  const [here, setHere] = useState<PresenceUser[]>([]);

  useEffect(() => {
    fetch("https://localhost:1234/health")
      .then((res) => {
        if (!res.ok) throw new Error("bad response");
        return res.json();
      })
      .then((data) => {
        setStatus(data?.ok === true ? "connected" : "offline");
      })
      .catch(() => setStatus("offline"));
  }, []);

  useEffect(() => {
    const parent = parentRef.current;
    if (!parent) return;

    const ydoc = new Y.Doc();
    const ytext = ydoc.getText("codemirror");
    const provider = new WebsocketProvider(
      "wss://localhost:1234",
      room,
      ydoc,
    );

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
      provider.awareness.off("change", syncHere);
      view.destroy();
      provider.destroy();
      ydoc.destroy();
    };
  }, [room, localUser]);

  return (
    <main>
      <h1>Huddle</h1>
      <p>
        {status === "checking" && "checking server…"}
        {status === "connected" && "server connected"}
        {status === "offline" && "server offline"}
        {" · "}
        room: {room}
        {" · "}
        you: {localUser.name}
      </p>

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
