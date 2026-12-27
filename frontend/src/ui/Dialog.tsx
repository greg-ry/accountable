import {
  useId,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { focusFirstControl } from "./focus";
import "./ui.css";

/** Open for as long as it is on the page. Its parent takes it away on `onClose`. */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose(): void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect, as closing gives focus back only while the dialog is still on the page.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      // Such as after saving a row that no longer matches the search.
      if (opener && !opener.isConnected) focusFirstControl();
    };
  }, []);

  function askToClose(event: SyntheticEvent) {
    event.preventDefault();
    onClose();
  }

  // A browser lets a second Escape close the dialog without asking, even during a save.
  function reopen() {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    onClose();
  }

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onCancel={askToClose}
      onClose={reopen}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}
