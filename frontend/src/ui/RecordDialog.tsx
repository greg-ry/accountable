import type { FormEvent, ReactNode } from "react";
import { Dialog } from "./Dialog";
import { useSaving } from "./useSaving";

export function RecordDialog({
  title,
  onSave,
  onClose,
  children,
}: {
  title: string;
  onSave(form: FormData): Promise<void>;
  onClose(): void;
  children: ReactNode;
}) {
  const { saving, errorMessage, save } = useSaving(onClose);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(() => onSave(form));
  }

  return (
    <Dialog title={title} onClose={() => !saving && onClose()}>
      <form onSubmit={submit}>
        <div className="fields">{children}</div>
        {errorMessage && <p role="alert">{errorMessage}</p>}
        <div className="dialog-buttons">
          <button
            type="button"
            className="outlined"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </button>
          {/* Not disabled, which would take the keyboard off it. */}
          <button type="submit" aria-disabled={saving}>
            Save
          </button>
        </div>
      </form>
    </Dialog>
  );
}
