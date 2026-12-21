import { afterEach, expect, it, vi } from "vitest";
import { applyTheme, readTheme } from "./theme";

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
});

it("is light when nothing is stored", () => {
  expect(readTheme()).toBe("light");
});

it("returns the stored choice", () => {
  applyTheme("dark");
  expect(readTheme()).toBe("dark");
  applyTheme("light");
  expect(readTheme()).toBe("light");
});

it("treats an unknown stored value as light", () => {
  localStorage.setItem("accountable-theme", "purple");
  expect(readTheme()).toBe("light");
});

it("sets the theme on the page", () => {
  applyTheme("dark");
  expect(document.documentElement.dataset.theme).toBe("dark");
});

it("still switches when storage is blocked", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  applyTheme("dark");
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(readTheme()).toBe("light");
});
