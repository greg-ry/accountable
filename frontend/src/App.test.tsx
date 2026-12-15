import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => vi.unstubAllGlobals());

it("shows the backend status once it answers", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ status: "ok" }));
  render(<App />);
  expect(await screen.findByText("Backend: ok")).toBeTruthy();
});

it("says so when the backend cannot be reached", async () => {
  vi.stubGlobal("fetch", async () => {
    throw new Error("offline");
  });
  render(<App />);
  expect(await screen.findByText("Backend: unreachable")).toBeTruthy();
});
