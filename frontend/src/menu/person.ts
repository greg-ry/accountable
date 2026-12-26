import type { User } from "@supabase/supabase-js";

export function displayName(user: User): string {
  // Set by hand in Supabase, so it can be anything.
  const name: unknown = user.user_metadata?.display_name;
  return (typeof name === "string" && name.trim()) || (user.email ?? "");
}

export function initials(name: string): string {
  const words = nameWords(name);
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  // Array.from splits by code point, so an emoji isn't cut in half.
  return ends
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
}

function nameWords(name: string): string[] {
  const isEmail = /^[^\s@]+@[^\s@]+$/.test(name);
  const words = isEmail
    ? name.split(/[+@]/)[0].split(/[._-]/)
    : name.split(/\s+/);
  return words.filter(Boolean);
}
