import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./App";
// The app loads it lazily. Loaded here first, so that no test waits for it.
import "./dashboard/DashboardPage";
import { sections } from "./sections";
import { noSales } from "./testing/dashboard";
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

it("shows the dashboard at the home address", async () => {
  fetchMock.mockImplementation(async () => Response.json(noSales));
  open("/");
  expect(
    await screen.findByRole("heading", { name: "Dashboard" }),
  ).toBeTruthy();
  expect(window.location.pathname).toBe("/");
  await screen.findByText("No deals yet.");
  const nav = within(screen.getByRole("navigation"));
  const current = nav
    .getAllByRole("link")
    .filter((link) => link.hasAttribute("aria-current"));
  expect(current.map((link) => link.textContent)).toEqual(["Dashboard"]);
});

it("shows the top bar, with a link to each section that is built", async () => {
  open("/organizations");
  await screen.findByText(/^No organizations yet/);
  const banner = within(screen.getByRole("banner"));
  expect(banner.getByText("Accountable")).toBeTruthy();
  expect(
    banner.getByRole("button", { name: "User menu for ada@example.com, A" }),
  ).toBeTruthy();
  const links = banner.getAllByRole("link");
  expect(links.map((link) => link.textContent)).toEqual([
    "Dashboard",
    "Organizations",
    "Contacts",
    "Deals",
    "Pipeline",
  ]);
  expect(links[0].getAttribute("aria-current")).toBeNull();
  expect(links[1].getAttribute("aria-current")).toBe("page");
});

it.each(sections)("has a page for $label", ({ path }) => {
  open(path);
  expect(screen.queryByText("Page not found.")).toBeNull();
});

it.each([
  ["/", "Dashboard, Accountable"],
  ["/organizations", "Organizations, Accountable"],
  ["/contacts", "Contacts, Accountable"],
  ["/deals", "Deals, Accountable"],
  ["/pipeline", "Pipeline, Accountable"],
  ["/nothing-here", "Page not found, Accountable"],
  ["/contacts/abc", "Page not found, Accountable"],
])("titles the tab of %s %j", (path, title) => {
  open(path);
  expect(document.title).toBe(title);
});

it("titles a record's tab with its section, then its name", async () => {
  fetchMock.mockImplementation(async (path) =>
    Response.json(
      path === "/api/contacts/5" ? { id: 5, name: "Priya Nair" } : [],
    ),
  );
  open("/contacts/5");
  expect(document.title).toBe("Contacts, Accountable");
  await screen.findByRole("heading", { name: "Priya Nair" });
  expect(document.title).toBe("Priya Nair, Accountable");
});

it("says when an address isn't a page, and links home", () => {
  open("/nothing-here");
  expect(screen.getByText("Page not found.")).toBeTruthy();
  const main = within(screen.getByRole("main"));
  expect(main.getByRole("link").getAttribute("href")).toBe("/");
  expect(screen.getByRole("searchbox", { name: "Search" })).toBeTruthy();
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
    screen.getByRole("button", { name: "User menu for sam@example.com, S" }),
  ).toBeTruthy();
  expect(screen.queryByText("Seen by Ada")).toBeNull();
  expect(screen.getByText("Loading…")).toBeTruthy();
  expect(screen.getByRole("searchbox", { name: "Search" })).toBeTruthy();
});

it("never shows what the last person searched for to the next one", async () => {
  open("/nothing-here");
  const box = () =>
    screen.getByRole<HTMLInputElement>("searchbox", { name: "Search" });
  fireEvent.change(box(), { target: { value: "acme" } });
  await screen.findByText("Nothing found.");
  act(() => state.changeSession(sessionOf("sam")));
  expect(box().value).toBe("");
  expect(screen.queryByText("Nothing found.")).toBeNull();
});

it("shows only the sign-in screen when signed out", () => {
  state.session = null;
  render(<App />);
  expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
  expect(screen.getByText("Accountable")).toBeTruthy();
  expect(document.title).toBe("Sign in, Accountable");
  expect(screen.queryByRole("banner")).toBeNull();
  expect(screen.queryByRole("searchbox")).toBeNull();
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
