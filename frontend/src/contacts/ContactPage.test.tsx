import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { ana, ben } from "../testing/contacts";
import { renderPage } from "../testing/renderPage";

const factOf = (term: string) =>
  screen.getByText(term, { selector: "dt" }).nextElementSibling!;

async function show(contact = ana, answers: Record<string, unknown> = {}) {
  renderPage(`/contacts/${contact.id}`, {
    [`GET /api/contacts/${contact.id}`]: contact,
    [`GET /api/contacts/${contact.id}/history`]: [],
    ...answers,
  });
  await screen.findByRole("heading", { name: contact.name });
}

it("shows the details, with a link to the organization and one to email", async () => {
  await show();
  expect(factOf("Job title").textContent).toBe("Buyer");
  expect(factOf("Phone").textContent).toBe("555 0100");
  expect(factOf("Status").textContent).toBe("Customer");
  expect(factOf("Added").textContent).toContain("Bo Example");
  const organization = screen.getByRole("link", { name: "Acme" });
  expect(organization.getAttribute("href")).toBe("/organizations/7");
  const email = screen.getByRole("link", { name: "ana@acme.com" });
  expect(email.getAttribute("href")).toBe("mailto:ana@acme.com");
});

it("encodes the email address in its link", async () => {
  await show({ ...ana, email: "a?cc=x&y@acme.com" });
  const email = screen.getByRole("link", { name: "a?cc=x&y@acme.com" });
  expect(email.getAttribute("href")).toBe("mailto:a%3Fcc%3Dx%26y@acme.com");
});

it("says which fields are empty", async () => {
  await show(ben);
  for (const term of ["Organization", "Job title", "Email", "Phone"])
    expect(factOf(term).textContent).toBe("none");
});

it("deletes and goes to the list", async () => {
  await show(ana, {
    "GET /api/contacts/5/links": { deals: 0, activities: 0 },
    "DELETE /api/contacts/5": undefined,
    "GET /api/contacts": [],
  });
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  const dialog = screen.getByRole("dialog", { name: "Delete Ana Silva?" });
  await within(dialog).findByText("Nothing else is linked to them.");
  await act(async () =>
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" })),
  );
  await screen.findByText(/^No contacts yet/);
  expect(window.location.pathname).toBe("/contacts");
});

it("says a deleted contact no longer exists and links to the list", async () => {
  const missing = new Response("{}", { status: 404 });
  renderPage("/contacts/5", {
    "GET /api/contacts/5": missing,
    "GET /api/contacts/5/history": missing,
  });
  const link = await screen.findByRole("link", { name: "Go to contacts" });
  expect(link.getAttribute("href")).toBe("/contacts");
  expect(screen.getByRole("alert").textContent).toBe(
    "This contact no longer exists. Go to contacts",
  );
});
