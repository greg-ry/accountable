import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { fleet, training } from "../testing/deals";
import { comeBack, renderPage } from "../testing/renderPage";

afterEach(() => vi.useRealTimers());

const factOf = (term: string) =>
  screen.getByText(term, { selector: "dt" }).nextElementSibling!;

async function show(deal = fleet, answers: Record<string, unknown> = {}) {
  vi.useFakeTimers({
    now: new Date(2026, 2, 25, 12),
    shouldAdvanceTime: true,
  });
  renderPage(`/deals/${deal.id}`, {
    [`GET /api/deals/${deal.id}`]: deal,
    [`GET /api/deals/${deal.id}/history`]: [],
    [`GET /api/deals/${deal.id}/timeline`]: [],
    ...answers,
  });
  await screen.findByRole("heading", { name: deal.name });
}

it("shows every field, with links to the organization and contact", async () => {
  await show();
  expect(factOf("Stage").textContent).toBe("Proposal");
  expect(factOf("Value").textContent).toBe("$124,000");
  expect(factOf("Chance of closing").textContent).toBe("50%");
  expect(factOf("Close date").textContent).toBe("Mar 24, 2026, late");
  expect(factOf("Added").textContent).toContain("Bo Example");
  expect(factOf("Last changed").textContent).toContain("Cy Example");
  const organization = screen.getByRole("link", { name: "Acme" });
  expect(organization.getAttribute("href")).toBe("/organizations/7");
  const contact = screen.getByRole("link", { name: "Ana Silva" });
  expect(contact.getAttribute("href")).toBe("/contacts/5");
});

it("says when there is no organization or contact", async () => {
  await show(training);
  expect(factOf("Organization").textContent).toBe("none");
  expect(factOf("Contact").textContent).toBe("none");
  expect(factOf("Close date").textContent).toBe("Feb 10, 2026");
});

it("opens the form to edit it", async () => {
  await show(fleet, { "GET /api/organizations": [], "GET /api/contacts": [] });
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  expect(
    screen.getByRole("dialog", { name: "Edit Fleet tracking" }),
  ).toBeTruthy();
});

it("waits with the form for a reload that has begun, so that it edits the latest", async () => {
  let reload = false;
  let finishReload: (deal: object) => void;
  await show(fleet, {
    "GET /api/deals/3": () =>
      reload ? new Promise((resolve) => (finishReload = resolve)) : fleet,
    "GET /api/organizations": [],
    "GET /api/contacts": [],
  });
  reload = true;
  await comeBack();
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  expect(screen.queryByLabelText("Stage")).toBeNull();
  await act(async () => finishReload({ ...fleet, stage: "won" }));
  const stage = await screen.findByLabelText<HTMLSelectElement>("Stage");
  expect(stage.value).toBe("won");
});

it("deletes and goes to the list", async () => {
  await show(fleet, {
    "GET /api/deals/3/links": { activities: 0 },
    "DELETE /api/deals/3": undefined,
    "GET /api/deals": [],
  });
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  const dialog = screen.getByRole("dialog", { name: "Delete Fleet tracking?" });
  await within(dialog).findByText("Nothing else is linked to it.");
  await act(async () =>
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" })),
  );
  await screen.findByText(/^No deals yet/);
  expect(window.location.pathname).toBe("/deals");
});

it("says a deleted deal no longer exists and links to the list", async () => {
  const missing = new Response("{}", { status: 404 });
  renderPage("/deals/3", {
    "GET /api/deals/3": missing,
    "GET /api/deals/3/history": missing,
  });
  const link = await screen.findByRole("link", { name: "Go to deals" });
  expect(link.getAttribute("href")).toBe("/deals");
  expect(screen.getByRole("alert").textContent).toBe(
    "This deal no longer exists. Go to deals",
  );
});
