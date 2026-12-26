import type { User } from "@supabase/supabase-js";
import { expect, it } from "vitest";
import { displayName, initials } from "./person";

function user(display_name?: unknown, email?: string) {
  return { email, user_metadata: { display_name } } as unknown as User;
}

it.each([
  ["Ada Lovelace", "Ada Lovelace"],
  ["  Ada  ", "Ada"],
  ["   ", "ada@example.com"],
  [undefined, "ada@example.com"],
  [42, "ada@example.com"],
])("shows the display name %j as %s", (name, shown) => {
  expect(displayName(user(name, "ada@example.com"))).toBe(shown);
});

it("copes with a user that has no email or metadata", () => {
  expect(displayName({} as User)).toBe("");
  expect(initials("")).toBe("");
});

it.each([
  ["Ada Lovelace", "AL"],
  ["ada king of lovelace", "AL"],
  ["Ada", "A"],
  ["ada@example.com", "A"],
  ["ada.king_of-lovelace+crm@example.com", "AC"],
  ["grace.hopper@example.com", "GH"],
  ["Jean-Luc Picard", "JP"],
  ["🦊 Fox", "🦊F"],
  ["...@example.com", ""],
])("gives %s the initials %s", (name, expected) => {
  expect(initials(name)).toBe(expected);
});
