import { useState } from "react";
import { messageFor } from "../api/client";

/** Runs one save at a time, and holds the message when it fails. */
export function useSaving(onSaved: () => void) {
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function save(request: () => Promise<void>) {
    if (saving) return;
    setErrorMessage("");
    setSaving(true);
    try {
      await request();
    } catch (error) {
      setErrorMessage(messageFor(error));
      return;
    } finally {
      setSaving(false);
    }
    onSaved();
  }

  return { saving, errorMessage, save };
}
