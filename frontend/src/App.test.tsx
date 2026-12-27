import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./App";
import { sections } from "./sections";
import { fakeDevice } from "./theme/fakeDevice";

const state = vi.hoisted(() => ({
  configured: true,
  session: null as unknown,
  changeSession: (() => {}) as (session: unknown) => void,
}));
vi.mock("./auth/supabase", () => ({
  get isConfigured() {
    return state.configured;
  },
  supabase: {
    auth: {
      onAuthStateChange: (callback: (e: string, s: unknown) => void) => {
        state.changeSession = (session) => {
          state.session = session;
          callback("SIGNED_IN", session);
        };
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

const sessionOf = (person: string) => ({
  access_token: person,
  user: { id: person, email: `${person}@example.com`, user_metadata: {} },
});

function open(path: string) {
  window.history.replaceState(null, "", path);
  return render(<App />);
}

beforeEach(() => {
  state.configured = true;
  state.session = sessionOf("ada");
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => Response.json([]));
  vi.stubGlobal("fetch", fetchMock);
  fakeDevice();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("leads from the home address to the organizations", async () => {
  open("/");
  expect(
    await screen.findByRole("heading", { name: "Organizations" }),
  ).toBeTruthy();
  expect(window.location.pathname).toBe("/organizations");
  await screen.findByText(/^No organizations yet/);
});

it("shows the top bar, with a link to each section that is built", async () => {
  open("/organizations");
  await screen.findByText(/^No organizations yet/);
  const banner = within(screen.getByRole("banner"));
  expect(banner.getByText("Accountable")).toBeTruthy();
  expect(
    banner.getByRole("button", { name: "User menu for ada@example.com" }),
  ).toBeTruthy();
  const links = banner.getAllByRole("link");
  expect(links.map((link) => link.textContent)).toEqual([
    "Organizations",
    "Contacts",
    "Deals",
    "Pipeline",
  ]);
  expect(links[0].getAttribute("aria-current")).toBe("page");
});

it.each(sections)("has a page for $label", ({ path }) => {
  open(path);
  expect(screen.queryByText("Page not found.")).toBeNull();
});

it("says when an address isn't a page, and links home", () => {
  open("/nothing-here");
  expect(screen.getByText("Page not found.")).toBeTruthy();
  const main = within(screen.getByRole("main"));
  expect(main.getByRole("link").getAttribute("href")).toBe("/");
  const nav = within(screen.getByRole("navigation"));
  for (const link of nav.getAllByRole("link"))
    expect(link.hasAttribute("aria-current")).toBe(false);
});

it("never shows the last person's lists to the next one", async () => {
  fetchMock.mockImplementation(async (_path, init) =>
    init.headers.get("Authorization") === "Bearer ada"
      ? Response.json([{ id: 1, name: "Seen by Ada" }])
      : new Promise(() => {}),
  );
  open("/organizations");
  await screen.findByText("Seen by Ada");
  act(() => state.changeSession(sessionOf("sam")));
  expect(
    screen.getByRole("button", { name: "User menu for sam@example.com" }),
  ).toBeTruthy();
  expect(screen.queryByText("Seen by Ada")).toBeNull();
  expect(screen.getByText("Loading…")).toBeTruthy();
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
