import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { Organization } from "../api/types";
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

const RECORD = "GET /api/organizations/7";
const HISTORY = "GET /api/organizations/7/history";

async function showAcme(answers: Record<string, unknown> = {}) {
  renderPage("/organizations/7", {
    [RECORD]: acme,
    [HISTORY]: [],
    ...answers,
  });
  await screen.findByRole("heading", { name: "Acme" });
}

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const factOf = (term: string) =>
  screen.getByText(term, { selector: "dt" }).nextElementSibling!;

it("shows every field, who added it and who last changed it", async () => {
  await showAcme();
  expect(factOf("Website").textContent).toBe("https://acme.com");
  expect(factOf("Industry").textContent).toBe("Tools");
  expect(factOf("Notes").textContent).toBe("Met in May\nLikes blue");
  // The class that keeps the line breaks on screen.
  expect(factOf("Notes").className).toBe("lines");
  expect(factOf("Added").textContent).toBe(
    `Bo Example, ${formatDay(acme.added_at)}`,
  );
  expect(factOf("Last changed").textContent).toBe(
    `Cy Example, ${formatDateTime(acme.changed_at)}`,
  );
});

it("links to the website without saying where the visitor came from", async () => {
  await showAcme();
  const link = screen.getByRole("link", { name: "https://acme.com" });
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

it("edits in the dialog, then shows the saved values", async () => {
  const answers: Record<string, unknown> = {
    [RECORD]: acme,
    [HISTORY]: [],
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
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("deletes, goes to the list and never asks for the record again", async () => {
  const loadRecord = vi.fn(() => acme);
  const loadHistory = vi.fn(() => []);
  renderPage("/organizations/7", {
    [RECORD]: loadRecord,
    [HISTORY]: loadHistory,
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
  act(() => {
    window.history.pushState(null, "", "/organizations/7");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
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

it("says an address with no record number isn't a page", async () => {
  renderPage("/organizations/acme", {});
  expect(
    await screen.findByRole("heading", { name: "Page not found." }),
  ).toBeTruthy();
});
