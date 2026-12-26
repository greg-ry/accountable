import { afterEach, expect, it, vi } from "vitest";
import { fakeDevice } from "./fakeDevice";
import { applyTheme, readTheme, watchSystemTheme } from "./theme";

afterEach(() => {
  vi.restoreAllMocks();
  applyTheme("light"); // forgets a choice held only in memory
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

const pageTheme = () => document.documentElement.dataset.theme;

function blockStorage() {
  for (const method of ["getItem", "setItem"] as const)
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new Error("blocked");
    });
}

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

it("still switches when storage is blocked, and keeps the choice", () => {
  blockStorage();
  expect(readTheme()).toBe("light");
  applyTheme("dark");
  expect(pageTheme()).toBe("dark");
  expect(readTheme()).toBe("dark");
});

it.each([
  [true, "dark"],
  [false, "light"],
])("system on a device with dark=%s is %s", (dark, expected) => {
  fakeDevice(dark);
  applyTheme("system");
  expect(readTheme()).toBe("system");
  expect(pageTheme()).toBe(expected);
});

it("follows the device while system is chosen, until stopped", () => {
  const device = fakeDevice();
  applyTheme("system");
  const stop = watchSystemTheme();
  device.setDark(true);
  expect(pageTheme()).toBe("dark");
  device.setDark(false);
  expect(pageTheme()).toBe("light");
  stop();
  device.setDark(true);
  expect(pageTheme()).toBe("light");
});

it("ignores the device once light or dark is chosen", () => {
  const device = fakeDevice();
  const stop = watchSystemTheme();
  applyTheme("light");
  device.setDark(true);
  expect(pageTheme()).toBe("light");
  stop();
});

it("follows the device when storage is blocked", () => {
  blockStorage();
  const device = fakeDevice();
  const stop = watchSystemTheme();
  applyTheme("system");
  device.setDark(true);
  expect(pageTheme()).toBe("dark");
  stop();
});
