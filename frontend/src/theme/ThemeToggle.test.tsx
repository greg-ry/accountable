import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ThemeToggle } from "./ThemeToggle";

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

it("switches to dark and back, and remembers the choice", () => {
  render(<ThemeToggle />);
  const button = screen.getByRole("button", { name: "Dark mode" });
  expect(button.getAttribute("aria-pressed")).toBe("false");

  fireEvent.click(button);
  expect(button.getAttribute("aria-pressed")).toBe("true");
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem("accountable-theme")).toBe("dark");

  fireEvent.click(button);
  expect(document.documentElement.dataset.theme).toBe("light");
});

it("starts in the stored mode", () => {
  localStorage.setItem("accountable-theme", "dark");
  render(<ThemeToggle />);
  expect(screen.getByRole("button").getAttribute("aria-pressed")).toBe("true");
});
