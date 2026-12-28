// Text, not type="number", which takes "45,000" for 45 where a comma marks the decimals.

const MOST_DOLLARS = 1_000_000_000;

/** Whole dollars as a person types them, such as "$45,000". Null for anything else, never a guess. */
export function readDollars(text: string): number | null {
  // Digits alone, or in groups of three, with the same separator between them all.
  const [, digits] =
    /^\s*\$?\s*(\d+|[1-9]\d{0,2}([, \u00a0\u202f])\d{3}(?:\2\d{3})*)\s*$/.exec(
      text,
    ) ?? [];
  return digits ? Number(digits.replace(/\D/g, "")) : null;
}

/** What is wrong with a deal's value, or nothing. */
export function problemWithDollars(text: string): string {
  const dollars = readDollars(text);
  if (dollars === null) return "Enter whole dollars, such as 45,000.";
  return dollars > MOST_DOLLARS ? "Enter $1,000,000,000 at most." : "";
}

/** A percentage from 0 to 100, or null for anything else. */
export function readChance(text: string): number | null {
  return /^\s*(\d{1,2}|100)\s*$/.test(text) ? Number(text) : null;
}
