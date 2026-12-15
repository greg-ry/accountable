import { useEffect, useState } from "react";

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
      <h1>Accountable</h1>
      <p>Backend: {backendStatus}</p>
    </main>
  );
}
