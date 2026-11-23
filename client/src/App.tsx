import { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [status, setStatus] = useState<"checking" | "connected" | "offline">(
    "checking",
  );

  useEffect(() => {
    fetch("http://localhost:1234/health")
      .then((res) => {
        if (!res.ok) throw new Error("bad response");
        return res.json();
      })
      .then((data) => {
        setStatus(data?.ok === true ? "connected" : "offline");
      })
      .catch(() => setStatus("offline"));
  }, []);

  return (
    <main>
      <h1>Huddle</h1>
      <p>
        {status === "checking" && "checking server…"}
        {status === "connected" && "server connected"}
        {status === "offline" && "server offline"}
      </p>
    </main>
  );
}

export default App;
