// Props to spread onto an input or textarea.
import type { FormEvent } from "react";

// The longest text the API accepts.
export const SHORT_TEXT = { maxLength: 200 };
export const LONG_TEXT = { maxLength: 10_000 };

/** For a date. Without them a year can have six digits, or be 0026. */
export const DATE_RANGE = { min: "2000-01-01", max: "2099-12-31" };
/** The same for a date with a time. */
export const TIME_RANGE = {
  min: `${DATE_RANGE.min}T00:00`,
  max: `${DATE_RANGE.max}T23:59`,
};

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

/** The same for a description. A textarea has no pattern, so the spaces are looked for here. */
export const REQUIRED_DESCRIPTION = {
  ...LONG_TEXT,
  required: true,
  onInvalid: (event: FormEvent<HTMLTextAreaElement>) =>
    event.currentTarget.setCustomValidity("Enter a description."),
  onChange: (event: FormEvent<HTMLTextAreaElement>) =>
    event.currentTarget.setCustomValidity(
      event.currentTarget.value.trim() ? "" : "Enter a description.",
    ),
};
