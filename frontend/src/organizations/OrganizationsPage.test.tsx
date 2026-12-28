import { onlineManager } from "@tanstack/react-query";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Organization } from "../api/types";
import { renderPage } from "../testing/renderPage";

afterEach(() => {
  vi.useRealTimers();
  onlineManager.setOnline(true);
});

const LIST = "GET /api/organizations";

const acme: Organization = {
  id: 7,
  name: "Acme",
  website: "https://acme.com",
  industry: "Tools",
  notes: "Met in May",
  added_by: "Bo Example",
  added_at: "2026-03-01T10:00:00Z",
  changed_by: "Cy Example",
  changed_at: "2026-03-02T10:00:00Z",
};

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const type = (name: string, value: string) =>
  fireEvent.change(field(name), { target: { value } });

async function showAcme(answers: Record<string, unknown> = {}) {
  renderPage("/organizations", { [LIST]: [acme], ...answers });
  await screen.findByText("Acme");
}

it("shows name, website, industry and who added it", async () => {
  await showAcme();
  const cells = within(screen.getAllByRole("row")[1]).getAllByRole("cell");
  expect(cells.slice(0, 4).map((cell) => cell.textContent)).toEqual([
    "Acme",
    "acme.com",
    "Tools",
    "Bo Example",
  ]);
  const name = screen.getByRole("link", { name: "Acme" });
  expect(name.getAttribute("href")).toBe("/organizations/7");
});

it("says when there are none", async () => {
  renderPage("/organizations", { [LIST]: [] });
  expect(
    await screen.findByText("No organizations yet. Add the first one."),
  ).toBeTruthy();
});

it("sends the typed values of a new one, then shows it", async () => {
  const added = vi.fn();
  const answers: Record<string, unknown> = {
    [LIST]: [],
    "POST /api/organizations": (body: unknown) => {
      added(body);
      answers[LIST] = [acme];
      return acme;
    },
  };
  renderPage("/organizations", answers);
  await screen.findByText(/^No organizations yet/);
  click("Add organization");
  expect(screen.getByRole("dialog", { name: "Add organization" })).toBeTruthy();
  type("Name", "Acme");
  type("Website", "acme.com");
  type("Industry", "Tools");
  type("Notes", "Met\nin May");
  click("Save");
  await screen.findByRole("link", { name: "Acme" });
  expect(added).toHaveBeenCalledExactlyOnceWith({
    name: "Acme",
    website: "acme.com",
    industry: "Tools",
    notes: "Met\nin May",
  });
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("edits the saved values", async () => {
  const saved = vi.fn(() => acme);
  await showAcme({ "PUT /api/organizations/7": saved });
  click("Edit Acme");
  expect(screen.getByRole("dialog", { name: "Edit Acme" })).toBeTruthy();
  expect(field("Website").value).toBe("https://acme.com");
  expect(field("Notes").value).toBe("Met in May");
  type("Industry", "Machines");
  await act(async () => click("Save"));
  expect(saved).toHaveBeenCalledExactlyOnceWith({
    name: "Acme",
    website: "https://acme.com",
    industry: "Machines",
    notes: "Met in May",
  });
});

it.each([
  [2, 1, "Its 2 contacts and 1 deal will stay, without an organization."],
  [1, 2, "Its 1 contact and 2 deals will stay, without an organization."],
  [3, 0, "Its 3 contacts will stay, without an organization."],
  [0, 1, "Its 1 deal will stay, without an organization."],
  [0, 0, "Nothing else is linked to it."],
])(
  "says what a delete does with %i contacts and %i deals",
  async (contacts, deals, text) => {
    await showAcme({ "GET /api/organizations/7/links": { contacts, deals } });
    click("Delete Acme");
    expect(await screen.findByText(text)).toBeTruthy();
  },
);

it("deletes, then takes the row away and moves to the search box", async () => {
  const answers: Record<string, unknown> = {
    "GET /api/organizations/7/links": { contacts: 0, deals: 0 },
    [LIST]: [acme],
    "DELETE /api/organizations/7": () => {
      answers[LIST] = [];
    },
  };
  renderPage("/organizations", answers);
  const opener = await screen.findByRole("button", { name: "Delete Acme" });
  opener.focus();
  fireEvent.click(opener);
  await screen.findByText("Nothing else is linked to it.");
  click("Delete");
  await screen.findByText(/^No organizations yet/);
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(document.activeElement).toBe(field("Search organizations"));
});

it("moves to the search box when a save takes the edited row away", async () => {
  const answers: Record<string, unknown> = {
    [LIST]: [acme],
    "PUT /api/organizations/7": () => {
      answers[LIST] = [{ ...acme, industry: "Machines" }];
      return acme;
    },
  };
  renderPage("/organizations", answers);
  await screen.findByText("Acme");
  type("Search organizations", "tools");
  const opener = screen.getByRole("button", { name: "Edit Acme" });
  opener.focus();
  fireEvent.click(opener);
  type("Industry", "Machines");
  click("Save");
  await screen.findByText("Nothing matches your search.");
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(document.activeElement).toBe(field("Search organizations"));
});

it.each(["", "   "])('asks for a name when it is "%s"', async (name) => {
  const saved = vi.fn(() => acme);
  await showAcme({ "PUT /api/organizations/7": saved });
  click("Edit Acme");
  type("Name", name);
  click("Save");
  expect(field("Name").validationMessage).toBe("Enter a name.");
  expect(saved).not.toHaveBeenCalled();
  type("Name", "Acme Ltd");
  await act(async () => click("Save"));
  expect(saved).toHaveBeenCalledOnce();
});

it("stops typing at the length the API accepts", async () => {
  await showAcme();
  click("Edit Acme");
  for (const name of ["Name", "Website", "Industry"])
    expect(field(name).maxLength).toBe(200);
  expect(field("Notes").maxLength).toBe(10_000);
});

it("tries a failed load once more, then says so", async () => {
  vi.useFakeTimers();
  const load = vi.fn(() => new Response("", { status: 500 }));
  renderPage("/organizations", { [LIST]: load });
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  expect(screen.getByRole("alert").textContent).toBe(
    "Something went wrong. Try again.",
  );
  expect(load).toHaveBeenCalledTimes(2);
});

it("doesn't ask again when the answer was a refusal", async () => {
  vi.useFakeTimers();
  const load = vi.fn(() => new Response("", { status: 403 }));
  renderPage("/organizations", { [LIST]: load });
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(load).toHaveBeenCalledOnce();
});

it("says there is no connection when the device is offline", async () => {
  vi.useFakeTimers();
  onlineManager.setOnline(false);
  renderPage("/organizations", {});
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  expect(screen.getByRole("alert").textContent).toBe(
    "Can't reach Accountable. Check your connection and try again.",
  );
});

it("sends a save even when the browser says it is offline", async () => {
  const saved = vi.fn(() => acme);
  await showAcme({ "PUT /api/organizations/7": saved });
  onlineManager.setOnline(false);
  click("Edit Acme");
  await act(async () => click("Save"));
  expect(saved).toHaveBeenCalledOnce();
});

it("keeps the table and says why when the reload after a save fails", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  let loads = 0;
  await showAcme({
    [LIST]: () => (loads++ ? new Response("", { status: 500 }) : [acme]),
    "PUT /api/organizations/7": acme,
  });
  click("Edit Acme");
  click("Save");
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Acme" })).toBeTruthy();
});
