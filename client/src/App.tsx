import { useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { EditorState } from "@codemirror/state";
import { EditorView, basicSetup } from "codemirror";
import { yCollab } from "y-codemirror.next";
import "./App.css";

const DEFAULT_ROOM = "demo";

const USER_COLORS = [
  { color: "#30bced", colorLight: "#30bced33" },
  { color: "#6eeb83", colorLight: "#6eeb8333" },
  { color: "#ffbc42", colorLight: "#ffbc4233" },
  { color: "#ecd444", colorLight: "#ecd44433" },
  { color: "#ee6352", colorLight: "#ee635233" },
  { color: "#9ac2c9", colorLight: "#9ac2c933" },
  { color: "#8acb88", colorLight: "#8acb8833" },
  { color: "#1be7ff", colorLight: "#1be7ff33" },
];

function getRoomFromUrl() {
  return (
    new URLSearchParams(window.location.search).get("room")?.trim() ||
    DEFAULT_ROOM
  );
}

function pickUserColor() {
  return USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)]!;
}

function App() {
  const parentRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"checking" | "connected" | "offline">(
    "checking",
  );
  const [room] = useState(getRoomFromUrl);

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

    const userColor = pickUserColor();
    provider.awareness.setLocalStateField("user", {
      name: `User ${Math.floor(Math.random() * 100)}`,
      color: userColor.color,
      colorLight: userColor.colorLight,
    });

    const state = EditorState.create({
      doc: ytext.toString(),
      extensions: [basicSetup, yCollab(ytext, provider.awareness)],
    });

    const view = new EditorView({ state, parent });

    return () => {
      view.destroy();
      provider.destroy();
      ydoc.destroy();
    };
  }, [room]);

  return (
    <main>
      <h1>Huddle</h1>
      <p>
        {status === "checking" && "checking server…"}
        {status === "connected" && "server connected"}
        {status === "offline" && "server offline"}
        {" · "}
        room: {room}
      </p>
      <div ref={parentRef} className="editor" />
    </main>
  );
}

export default App;
