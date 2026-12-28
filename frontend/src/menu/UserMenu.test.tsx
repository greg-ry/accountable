import type { User } from "@supabase/supabase-js";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fakeDevice } from "../theme/fakeDevice";
import { UserMenu } from "./UserMenu";

const ada = {
  email: "ada@example.com",
  user_metadata: { display_name: "Ada Lovelace" },
} as unknown as User;

beforeEach(() => {
  fakeDevice(true);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

// jsdom can't open a popover, so what's inside counts as hidden.
const hidden = true;
const radio = (name: string) =>
  screen.getByRole<HTMLInputElement>("radio", { name, hidden });

it("shows the initials, name and email", () => {
  render(<UserMenu user={ada} onSignOut={() => {}} />);
  const button = screen.getByRole("button", {
    name: "User menu for Ada Lovelace, AL",
  });
  expect(button.textContent).toBe("AL");
  expect(screen.getByText("Ada Lovelace")).toBeTruthy();
  expect(screen.getByText("ada@example.com")).toBeTruthy();
});

it("shows the email once when there is no display name", () => {
  const user = { email: "bo@example.com", user_metadata: {} } as User;
  render(<UserMenu user={user} onSignOut={() => {}} />);
  expect(screen.getAllByText("bo@example.com")).toHaveLength(1);
});

it("applies and saves the chosen theme", () => {
  render(<UserMenu user={ada} onSignOut={() => {}} />);
  expect(screen.getByRole("group", { name: "Theme", hidden })).toBeTruthy();
  expect(radio("Light").checked).toBe(true);

  for (const [name, saved, shown] of [
    ["Dark", "dark", "dark"],
    ["Light", "light", "light"],
    ["System", "system", "dark"],
  ]) {
    fireEvent.click(radio(name));
    expect(radio(name).checked).toBe(true);
    expect(localStorage.getItem("accountable-theme")).toBe(saved);
    expect(document.documentElement.dataset.theme).toBe(shown);
  }
});

it("starts on the saved choice", () => {
  localStorage.setItem("accountable-theme", "system");
  render(<UserMenu user={ada} onSignOut={() => {}} />);
  expect(radio("System").checked).toBe(true);
});

it("signs out", () => {
  const onSignOut = vi.fn();
  render(<UserMenu user={ada} onSignOut={onSignOut} />);
  fireEvent.click(screen.getByRole("button", { name: "Sign out", hidden }));
  expect(onSignOut).toHaveBeenCalledOnce();
});
