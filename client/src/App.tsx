import { useEffect, useRef, useState } from "react";
import "./App.css";

function App() {
  const [status, setStatus] = useState<"checking" | "connected" | "offline">(
    "checking",
  );
  const [wsStatus, setWsStatus] = useState<"idle" | "open" | "closed">("idle");
  const [roomId, setRoomId] = useState("demo");
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<string[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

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
    return () => {
      wsRef.current?.close();
    };
  }, []);

  function connect() {
    wsRef.current?.close();
    setMessages([]);
    setWsStatus("idle");

    const ws = new WebSocket(`wss://localhost:1234/${roomId.trim() || "demo"}`);
    wsRef.current = ws;

    ws.addEventListener("open", () => setWsStatus("open"));
    ws.addEventListener("close", () => setWsStatus("closed"));
    ws.addEventListener("error", () => setWsStatus("closed"));
    ws.addEventListener("message", (event) => {
      setMessages((prev) => [...prev, String(event.data)]);
    });
  }

  function send() {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !text.trim()) return;
    ws.send(text.trim());
    setMessages((prev) => [...prev, `you: ${text.trim()}`]);
    setText("");
  }

  return (
    <main>
      <h1>Huddle</h1>
      <p>
        {status === "checking" && "checking server…"}
        {status === "connected" && "server connected"}
        {status === "offline" && "server offline"}
      </p>

      <div className="row">
        <input
          value={roomId}
          onChange={(e) => setRoomId(e.target.value)}
          placeholder="room"
        />
        <button type="button" onClick={connect}>
          Join
        </button>
        <span>ws: {wsStatus}</span>
      </div>

      <div className="row">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
          }}
          placeholder="message"
          disabled={wsStatus !== "open"}
        />
        <button type="button" onClick={send} disabled={wsStatus !== "open"}>
          Send
        </button>
      </div>

      <ul className="messages">
        {messages.map((msg, i) => (
          <li key={`${i}-${msg}`}>{msg}</li>
        ))}
      </ul>
    </main>
  );
}

export default App;
