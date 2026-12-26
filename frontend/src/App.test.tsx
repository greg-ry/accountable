import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./App";
import { fakeDevice } from "./theme/fakeDevice";

const state = vi.hoisted(() => ({
  configured: true,
  session: null as unknown,
}));
vi.mock("./auth/supabase", () => ({
  get isConfigured() {
    return state.configured;
  },
  supabase: {
    auth: {
      onAuthStateChange: (callback: (e: string, s: unknown) => void) => {
        if (state.session !== undefined) callback("INITIAL", state.session);
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      getSession: async () => ({
        data: { session: state.session },
        error: null,
      }),
    },
  },
}));

const fetchMock = vi.fn();

beforeEach(() => {
  state.configured = true;
  state.session = {
    access_token: "abc",
    user: { email: "ada@example.com", user_metadata: {} },
  };
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(Response.json({ status: "ok" }));
  vi.stubGlobal("fetch", fetchMock);
  fakeDevice();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("shows the top bar and the connection when signed in", async () => {
  render(<App />);
  expect(await screen.findByText("Connected")).toBeTruthy();
  expect(screen.getByRole("banner").textContent).toContain("Accountable");
  expect(screen.getByRole("heading", { name: "Home" })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "User menu for ada@example.com" }),
  ).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Sign in" })).toBeNull();
});

it.each([
  ["cannot be reached", () => Promise.reject(new Error("offline"))],
  ["answers with an error", async () => new Response("", { status: 503 })],
])("says so when the backend %s", async (_case, answer) => {
  fetchMock.mockImplementation(answer);
  render(<App />);
  expect(await screen.findByText(/^Can't reach Accountable/)).toBeTruthy();
});

it("shows only the sign-in screen when signed out", () => {
  state.session = null;
  render(<App />);
  expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
  expect(screen.getByText("Accountable")).toBeTruthy();
  expect(screen.queryByRole("banner")).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("shows nothing while the session loads", () => {
  state.session = undefined;
  const { container } = render(<App />);
  expect(container.textContent).toBe("");
  expect(fetchMock).not.toHaveBeenCalled();
});

it("explains missing settings", () => {
  state.configured = false;
  render(<App />);
  expect(screen.getByRole("alert").textContent).toContain("SUPABASE_URL");
});

it("follows the device on the sign-in screen", () => {
  const device = fakeDevice();
  localStorage.setItem("accountable-theme", "system");
  state.session = null;
  render(<App />);
  device.setDark(true);
  expect(document.documentElement.dataset.theme).toBe("dark");
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
