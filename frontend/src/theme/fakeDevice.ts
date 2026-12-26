import { vi } from "vitest";

// jsdom has no matchMedia.
export function fakeDevice(startsDark = false) {
  const listeners = new Set<() => void>();
  const media = {
    matches: startsDark,
    addEventListener: (_type: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) =>
      listeners.delete(listener),
  };
  vi.stubGlobal("matchMedia", () => media);
  return {
    setDark(dark: boolean) {
      media.matches = dark;
      listeners.forEach((listener) => listener());
    },
  };
}
