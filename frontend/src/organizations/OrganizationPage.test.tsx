import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Organization } from "../api/types";
import { ana, ben } from "../testing/contacts";
import { fleet, training } from "../testing/deals";
import { renderPage } from "../testing/renderPage";
import { formatDateTime, formatDay } from "../ui/format";

const acme: Organization = {
  id: 7,
  name: "Acme",
  website: "https://acme.com",
  industry: "Tools",
  notes: "Met in May\nLikes blue",
  added_by: "Bo Example",
  added_at: "2026-03-01T10:00:00Z",
  changed_by: "Cy Example",
  changed_at: "2026-03-02T10:00:00Z",
};

afterEach(() => vi.useRealTimers());

const RECORD = "GET /api/organizations/7";
const HISTORY = "GET /api/organizations/7/history";

const CONTACTS = "GET /api/contacts";
const DEALS = "GET /api/deals";
const NO_LINKS = { [CONTACTS]: [], [DEALS]: [] };

async function showAcme(answers: Record<string, unknown> = {}) {
  renderPage("/organizations/7", {
    [RECORD]: acme,
    [HISTORY]: [],
    ...NO_LINKS,
    ...answers,
  });
  await screen.findByRole("heading", { name: "Acme" });
}

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const type = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
const factOf = (term: string) =>
  screen.getByText(term, { selector: "dt" }).nextElementSibling!;

it("shows every field, who added it and who last changed it", async () => {
  await showAcme();
  expect(factOf("Website").textContent).toBe("acme.com");
  expect(factOf("Industry").textContent).toBe("Tools");
  expect(factOf("Notes").textContent).toBe("Met in May\nLikes blue");
  // The class that keeps the line breaks on screen.
  expect(factOf("Notes").className).toBe("lines");
  expect(factOf("Added").textContent).toBe(
    `Bo Example, ${formatDay(acme.added_at)}`,
  );
  expect(factOf("Last changed").textContent).toBe(
    `Cy Example, ${formatDateTime(acme.changed_at, new Date())}`,
  );
});

it("links to the website without saying where the visitor came from", async () => {
  await showAcme();
  const link = screen.getByRole("link", { name: "acme.com" });
  expect(link.getAttribute("href")).toBe("https://acme.com");
  expect(link.getAttribute("rel")).toBe("noreferrer");
});

it("says which fields are empty", async () => {
  await showAcme({
    [RECORD]: { ...acme, website: null, industry: null, notes: null },
  });
  for (const term of ["Website", "Industry", "Notes"])
    expect(factOf(term).textContent).toBe("none");
});

it("lists only its own contacts and deals, each linking to its page", async () => {
  await showAcme({ [CONTACTS]: [ana, ben], [DEALS]: [fleet, training] });
  const contacts = within(screen.getByRole("region", { name: "Contacts" }));
  const contact = await contacts.findByRole("link");
  expect(contact.textContent).toBe("Ana Silva");
  expect(contact.getAttribute("href")).toBe("/contacts/5");
  expect(contacts.getByText("Buyer")).toBeTruthy();
  const deals = within(screen.getByRole("region", { name: "Deals" }));
  const deal = await deals.findByRole("link");
  expect(deal.textContent).toBe("Fleet tracking");
  expect(deal.getAttribute("href")).toBe("/deals/3");
  expect(deals.getByRole("listitem").textContent).toBe(
    "Fleet trackingProposal, $124,000",
  );
});

it("says when it has no contacts and no deals", async () => {
  await showAcme({ [CONTACTS]: [ben], [DEALS]: [training] });
  expect(await screen.findByText("No contacts yet.")).toBeTruthy();
  expect(await screen.findByText("No deals yet.")).toBeTruthy();
});

it.each([
  ["Contacts", CONTACTS],
  ["Deals", DEALS],
])("says when its %s can't be loaded", async (title, list) => {
  await showAcme({ [list]: new Response("", { status: 403 }) });
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("Something went wrong. Try again.");
  expect(screen.getByRole("region", { name: title }).contains(alert)).toBe(
    true,
  );
});

it.each(["Add contact", "Add deal"])(
  "%s starts with this organization chosen",
  async (label) => {
    await showAcme({ "GET /api/organizations": [acme] });
    click(label);
    const dialog = within(screen.getByRole("dialog", { name: label }));
    await dialog.findByRole("option", { name: "Acme" });
    const select = dialog.getByLabelText<HTMLSelectElement>("Organization");
    expect(select.value).toBe("7");
  },
);

it("shows a contact that was added from here", async () => {
  const answers: Record<string, unknown> = {
    [RECORD]: acme,
    [HISTORY]: [],
    ...NO_LINKS,
    "GET /api/organizations": [acme],
    "POST /api/contacts": () => {
      answers[CONTACTS] = [ana];
      return ana;
    },
  };
  renderPage("/organizations/7", answers);
  await screen.findByRole("heading", { name: "Acme" });
  click("Add contact");
  type("Name", "Ana Silva");
  click("Save");
  expect(await screen.findByRole("link", { name: "Ana Silva" })).toBeTruthy();
});

it("edits in the dialog, then shows the saved values", async () => {
  const answers: Record<string, unknown> = {
    [RECORD]: acme,
    [HISTORY]: [],
    ...NO_LINKS,
    "PUT /api/organizations/7": () => {
      answers[RECORD] = { ...acme, name: "Acme Ltd" };
      return answers[RECORD];
    },
  };
  renderPage("/organizations/7", answers);
  await screen.findByRole("heading", { name: "Acme" });
  click("Edit");
  expect(screen.getByRole("dialog", { name: "Edit Acme" })).toBeTruthy();
  await act(async () => click("Save"));
  expect(await screen.findByRole("heading", { name: "Acme Ltd" })).toBeTruthy();
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("deletes, goes to the list and never asks for the record again", async () => {
  const loadRecord = vi.fn(() => acme);
  const loadHistory = vi.fn(() => []);
  renderPage("/organizations/7", {
    [RECORD]: loadRecord,
    [HISTORY]: loadHistory,
    ...NO_LINKS,
    "GET /api/organizations/7/links": { contacts: 0, deals: 0 },
    "DELETE /api/organizations/7": undefined,
    "GET /api/organizations": [],
  });
  await screen.findByRole("heading", { name: "Acme" });
  click("Delete");
  const dialog = screen.getByRole("dialog", { name: "Delete Acme?" });
  await within(dialog).findByText("Nothing else is linked to it.");
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await screen.findByText(/^No organizations yet/);
  expect(window.location.pathname).toBe("/organizations");
  await vi.waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByLabelText("Search organizations"),
    ),
  );
  expect(loadRecord).toHaveBeenCalledOnce();
  expect(loadHistory).toHaveBeenCalledOnce();
  // Nothing is left of it to show, should its address be opened again.
  goTo("/organizations/7");
  expect(screen.queryByRole("heading", { name: "Acme" })).toBeNull();
  expect(screen.getByText("Loading…")).toBeTruthy();
});

it("says a deleted organization no longer exists and links to the list", async () => {
  const missing = new Response("{}", { status: 404 });
  renderPage("/organizations/7", { [RECORD]: missing, [HISTORY]: missing });
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe(
    "This organization no longer exists. Go to organizations",
  );
  const link = within(alert).getByRole("link", { name: "Go to organizations" });
  expect(link.getAttribute("href")).toBe("/organizations");
});

it("closes an open dialog when the address changes to another record", async () => {
  await showAcme({
    "GET /api/organizations/8": { ...acme, id: 8, name: "Bolt" },
    "GET /api/organizations/8/history": [],
  });
  click("Edit");
  goTo("/organizations/8");
  await screen.findByRole("heading", { name: "Bolt" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("doesn't show the deleted row from a list it had loaded before", async () => {
  let listLoads = 0;
  renderPage("/organizations", {
    "GET /api/organizations": () =>
      listLoads++ ? new Promise(() => {}) : [acme],
    [RECORD]: acme,
    [HISTORY]: [],
    ...NO_LINKS,
    "GET /api/organizations/7/links": { contacts: 0, deals: 0 },
    "DELETE /api/organizations/7": undefined,
  });
  fireEvent.click(await screen.findByRole("link", { name: "Acme" }));
  await screen.findByRole("heading", { name: "Acme" });
  click("Delete");
  const dialog = screen.getByRole("dialog");
  await within(dialog).findByText("Nothing else is linked to it.");
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await screen.findByRole("heading", { name: "Organizations" });
  expect(screen.queryByRole("link", { name: "Acme" })).toBeNull();
  expect(screen.getByText("Loading…")).toBeTruthy();
});

it("never shows the old name on the list after a rename", async () => {
  let listLoads = 0;
  const answers: Record<string, unknown> = {
    "GET /api/organizations": () =>
      listLoads++ ? new Promise(() => {}) : [acme],
    [RECORD]: acme,
    [HISTORY]: [],
    ...NO_LINKS,
    "PUT /api/organizations/7": () => {
      answers[RECORD] = { ...acme, name: "Acme Ltd" };
      return answers[RECORD];
    },
  };
  renderPage("/organizations", answers);
  fireEvent.click(await screen.findByRole("link", { name: "Acme" }));
  await screen.findByRole("heading", { name: "Acme" });
  click("Edit");
  click("Save");
  await screen.findByRole("heading", { name: "Acme Ltd" });
  fireEvent.click(screen.getByRole("link", { name: "Organizations" }));
  await screen.findByRole("heading", { name: "Organizations" });
  expect(screen.queryByRole("link", { name: "Acme" })).toBeNull();
  expect(screen.getByText("Loading…")).toBeTruthy();
});

it("stays where the person has gone while a delete was saving", async () => {
  let answer!: () => void;
  const deleted = vi.fn(
    () => new Promise<void>((resolve) => (answer = resolve)),
  );
  const loadOther = vi.fn(() => ({ ...acme, id: 8, name: "Bolt" }));
  await showAcme({
    "GET /api/organizations/7/links": { contacts: 0, deals: 0 },
    "DELETE /api/organizations/7": deleted,
    "GET /api/organizations/8": loadOther,
    "GET /api/organizations/8/history": [],
  });
  click("Delete");
  const dialog = screen.getByRole("dialog");
  await within(dialog).findByText("Nothing else is linked to it.");
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await vi.waitFor(() => expect(deleted).toHaveBeenCalled());
  goTo("/organizations/8");
  await screen.findByRole("heading", { name: "Bolt" });
  const chosen = screen.getByRole("button", { name: "Delete" });
  chosen.focus();
  await act(async () => answer());
  // The reload that follows a change shows the delete has been dealt with.
  await vi.waitFor(() => expect(loadOther).toHaveBeenCalledTimes(2));
  await act(() => new Promise((settled) => setTimeout(settled, 20)));
  expect(window.location.pathname).toBe("/organizations/8");
  expect(document.activeElement).toBe(chosen);
});

async function saveThenReloadWith(reload: Response) {
  const answers: Record<string, unknown> = {
    [RECORD]: acme,
    [HISTORY]: [],
    ...NO_LINKS,
    "PUT /api/organizations/7": () => {
      answers[RECORD] = reload;
      return acme;
    },
  };
  renderPage("/organizations/7", answers);
  await screen.findByRole("heading", { name: "Acme" });
  click("Edit");
  click("Save");
  await act(() => vi.advanceTimersByTimeAsync(10_000));
}

it("says so above the details when the record disappears after it was shown", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await saveThenReloadWith(new Response("{}", { status: 404 }));
  expect(screen.getByRole("alert").textContent).toContain(
    "This organization no longer exists.",
  );
  expect(screen.getByRole("heading", { name: "Acme" })).toBeTruthy();
});

it("keeps the old details, with a message above, when a reload fails", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await saveThenReloadWith(new Response("", { status: 500 }));
  const alert = screen.getByRole("alert");
  expect(alert.textContent).toBe("Something went wrong. Try again.");
  const details = screen.getByRole("region", { name: "Details" });
  expect(within(details).getByText("Tools")).toBeTruthy();
  expect(alert.compareDocumentPosition(details)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
});

it.each(["acme", "0", "07", "2147483648", "99999999999"])(
  "says /organizations/%s isn't a page",
  async (id) => {
    renderPage(`/organizations/${id}`, {});
    expect(
      await screen.findByRole("heading", { name: "Page not found." }),
    ).toBeTruthy();
  },
);

it("asks for the largest record number there can be", async () => {
  const missing = new Response("{}", { status: 404 });
  renderPage("/organizations/2147483647", {
    "GET /api/organizations/2147483647": missing,
    "GET /api/organizations/2147483647/history": missing,
  });
  expect(
    await screen.findByText("This organization no longer exists."),
  ).toBeTruthy();
});

function goTo(path: string) {
  act(() => {
    window.history.pushState(null, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
}
