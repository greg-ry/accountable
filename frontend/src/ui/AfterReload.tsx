import { useIsFetching } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Dialog } from "./Dialog";

/**
 * Opens a form to edit something once it isn't being reloaded. The form saves every
 * field, so one filled in from before a teammate's change would undo that change.
 */
export function AfterReload({
  title,
  path,
  onClose,
  children,
}: {
  title: string;
  /** What the page loads it from. Without one, waits for all that is loading. */
  path?: string;
  onClose(): void;
  children: ReactNode;
}) {
  // From the cache, as a click can come before the page has heard of the reload.
  const isFetching = useIsFetching(path ? { queryKey: [path] } : {}) > 0;
  // Later reloads leave the open form alone, with what was typed.
  const [isReady, setIsReady] = useState(!isFetching);
  if (!isReady && !isFetching) setIsReady(true);
  if (isReady) return children;
  return (
    <Dialog title={title} onClose={onClose}>
      <p role="status">Loading…</p>
      <div className="dialog-buttons">
        <button type="button" className="outlined" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  );
}
