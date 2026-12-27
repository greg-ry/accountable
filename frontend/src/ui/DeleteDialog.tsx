import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { messageFor } from "../api/client";
import { Dialog } from "./Dialog";
import { useSaving } from "./useSaving";

export function DeleteDialog({
  name,
  consequence,
  onDelete,
  onClose,
}: {
  name: string;
  consequence: () => Promise<string>;
  onDelete(): Promise<void>;
  onClose(): void;
}) {
  const { text, loadError } = useConsequence(consequence);
  const { saving, errorMessage, save } = useSaving(closeAfterDelete);
  const buttons = useRef<HTMLDivElement>(null);
  const problem = loadError || errorMessage;

  // The button that opened the dialog goes with its record, so it can't keep the keyboard.
  function closeAfterDelete() {
    const hasLeftThePage = !buttons.current;
    if (hasLeftThePage) return;
    flushSync(onClose);
    focusFirstControl();
  }

  return (
    <Dialog title={`Delete ${name}?`} onClose={() => !saving && onClose()}>
      {!loadError && <p role="status">{text ?? "Loading…"}</p>}
      {problem && <p role="alert">{problem}</p>}
      <div ref={buttons} className="dialog-buttons">
        {/* First, so that the dialog opens with it chosen. */}
        <button
          type="button"
          className="outlined"
          disabled={saving}
          onClick={onClose}
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={text === undefined}
          // Not disabled, which would take the keyboard off it.
          aria-disabled={saving}
          onClick={() => save(onDelete)}
        >
          Delete
        </button>
      </div>
    </Dialog>
  );
}

/** On a page with a table, this is its search box. */
function focusFirstControl() {
  document
    .querySelector<HTMLElement>("main :is(input, button, a[href])")
    ?.focus();
}

function useConsequence(consequence: () => Promise<string>) {
  const [text, setText] = useState<string>();
  const [loadError, setLoadError] = useState("");
  // Loads once, though a parent may pass a new function each time it renders.
  const load = useEffectEvent(consequence);

  useEffect(() => {
    load().then(setText, (error) => setLoadError(messageFor(error)));
  }, []);

  return { text, loadError };
}
