// Props to spread onto an input or textarea.
import type { FormEvent } from "react";

// The longest text the API accepts.
export const SHORT_TEXT = { maxLength: 200 };
export const LONG_TEXT = { maxLength: 10_000 };

/** A name that can't be left empty, or filled with spaces, which the API trims away. */
export const REQUIRED_NAME = {
  ...SHORT_TEXT,
  required: true,
  pattern: ".*\\S.*",
  onInvalid: (event: FormEvent<HTMLInputElement>) =>
    event.currentTarget.setCustomValidity("Enter a name."),
  // Or the input would stay invalid whatever is typed.
  onChange: (event: FormEvent<HTMLInputElement>) =>
    event.currentTarget.setCustomValidity(""),
};
