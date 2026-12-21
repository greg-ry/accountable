import { useEffect, useState } from "react";
import { ThemeToggle } from "./theme/ThemeToggle";

export function App() {
  const [backendStatus, setBackendStatus] = useState("checking");

  useEffect(() => {
    fetch("/api/health")
      .then((response) => response.json())
      .then((body: { status: string }) => setBackendStatus(body.status))
      .catch(() => setBackendStatus("unreachable"));
  }, []);

  return (
    <main>
      <ThemeToggle />
      <h1>Accountable</h1>
      <p>Backend: {backendStatus}</p>
    </main>
  );
}
