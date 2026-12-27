import { ApiError, messageFor } from "../api/client";
import "./ui.css";

/** What a page shows until it has its data. */
export function PageState({
  error,
  missingText,
}: {
  error: Error | null;
  missingText: string;
}) {
  if (!error) return <p role="status">Loading…</p>;
  const isMissing = error instanceof ApiError && error.status === 404;
  return (
    <p role="alert" className="page-error">
      {isMissing ? missingText : messageFor(error)}
    </p>
  );
}
