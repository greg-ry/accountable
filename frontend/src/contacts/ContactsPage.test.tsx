import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ana, ben } from "../testing/contacts";
import { renderPage } from "../testing/renderPage";

const LIST = "GET /api/contacts";
const ORGANIZATIONS = "GET /api/organizations";
const organizations = [
  { id: 9, name: "Zenith" },
  { id: 7, name: "Acme" },
];

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const type = (name: string, value: string) =>
  fireEvent.change(field(name), { target: { value } });
// The names in the table, which is gone when no row is shown.
const names = () =>
  screen
    .queryAllByRole("table")
    .flatMap((table) => within(table).getAllByRole("link"))
    .map((link) => link.textContent);
const optionsOf = (select: HTMLElement) =>
  within(select)
    .getAllByRole("option")
    .map((option) => option.textContent);
const inDialog = <E extends HTMLElement = HTMLInputElement>(name: string) =>
  within(screen.getByRole("dialog")).getByLabelText<E>(name);
const fill = (name: string, value: string) =>
  fireEvent.change(inDialog(name), { target: { value } });

async function showContacts(
  answers: Record<string, unknown> = {},
  address = "",
) {
  renderPage(`/contacts${address}`, {
    [LIST]: [ana, ben],
    [ORGANIZATIONS]: organizations,
    ...answers,
  });
  await screen.findByText("Ana Silva");
}

it("shows name, organization, job title, email, status and who added it", async () => {
  await showContacts();
  const cells = within(screen.getAllByRole("row")[1]).getAllByRole("cell");
  expect(cells.slice(0, 6).map((cell) => cell.textContent)).toEqual([
    "Ana Silva",
    "Acme",
    "Buyer",
    "ana@acme.com",
    "Customer",
    "Bo Example",
  ]);
  const name = screen.getByRole("link", { name: "Ana Silva" });
  expect(name.getAttribute("href")).toBe("/contacts/5");
});

it("is in the top bar", async () => {
  await showContacts();
  const link = screen.getByRole("link", { name: "Contacts" });
  expect(link.getAttribute("href")).toBe("/contacts");
});

it("filters by status, together with the search box", async () => {
  await showContacts({
    [LIST]: [ana, ben, { ...ben, id: 8, name: "Cara Diaz" }],
  });
  expect(optionsOf(field("Status"))).toEqual([
    "All",
    "Lead",
    "Qualified",
    "Customer",
  ]);
  type("Status", "lead");
  expect(names()).toEqual(["Ben Okoro", "Cara Diaz"]);
  type("Search contacts", "cara");
  expect(names()).toEqual(["Cara Diaz"]);
  type("Status", "customer");
  expect(names()).toEqual([]);
  type("Search contacts", "");
  expect(names()).toEqual(["Ana Silva"]);
  type("Status", "");
  expect(names()).toHaveLength(3);
});

it("sorts Status as Lead, Qualified, Customer, and still finds it by name", async () => {
  const cara = { ...ben, id: 8, name: "Cara Diaz", status: "qualified" };
  await showContacts({ [LIST]: [ana, ben, cara] });
  click("Status");
  expect(names()).toEqual(["Ben Okoro", "Cara Diaz", "Ana Silva"]);
  click("Status");
  expect(names()).toEqual(["Ana Silva", "Cara Diaz", "Ben Okoro"]);
  type("Search contacts", "quali");
  expect(names()).toEqual(["Cara Diaz"]);
});

it("opens with the search, status and sort in its address", async () => {
  await showContacts(
    { [LIST]: [ana, { ...ana, id: 9, name: "Abe Silva" }, ben] },
    "?search=silva&status=customer&sort=-name",
  );
  expect(field("Search contacts").value).toBe("silva");
  expect(field("Status").value).toBe("customer");
  expect(names()).toEqual(["Ana Silva", "Abe Silva"]);
});

it("ignores a status and a sort in the address that don't exist", async () => {
  await showContacts({}, "?status=friend&sort=-shoe_size");
  expect(field("Status").value).toBe("");
  expect(names()).toEqual(["Ana Silva", "Ben Okoro"]);
});

it("puts only what was chosen in the address, without new steps for Back", async () => {
  await showContacts();
  const steps = window.history.length;
  type("Search contacts", "a & b");
  expect(window.location.search).toBe("?search=a+%26+b");
  type("Status", "lead");
  expect(window.location.search).toBe("?search=a+%26+b&status=lead");
  type("Search contacts", "");
  type("Status", "");
  expect(window.location.search).toBe("");
  click("Name");
  expect(window.location.search).toBe("?sort=-name");
  click("Name");
  expect(window.location.search).toBe("?sort=name");
  expect(window.history.length).toBe(steps);
});

it("says nothing matches when no contact has the chosen status", async () => {
  await showContacts();
  type("Status", "qualified");
  const main = within(screen.getByRole("main"));
  expect(main.getByRole("status").textContent).toBe(
    "Nothing matches your search.",
  );
});

it("says when there are none", async () => {
  renderPage("/contacts", { [LIST]: [] });
  expect(
    await screen.findByText("No contacts yet. Add the first one."),
  ).toBeTruthy();
});

const organizationsLoaded = () =>
  screen.findByRole("option", { name: "Zenith" });

it("adds a contact that starts as a lead with no organization", async () => {
  const added = vi.fn(() => ben);
  await showContacts({ "POST /api/contacts": added });
  click("Add contact");
  expect(screen.getByRole("dialog", { name: "Add contact" })).toBeTruthy();
  await organizationsLoaded();
  const select = inDialog<HTMLSelectElement>("Organization");
  expect(select.nodeName).toBe("SELECT");
  expect(optionsOf(select)).toEqual(["None", "Acme", "Zenith"]);
  expect(inDialog("Status").value).toBe("lead");
  fill("Name", "Ben Okoro");
  await act(async () => click("Save"));
  expect(added).toHaveBeenCalledExactlyOnceWith({
    name: "Ben Okoro",
    email: "",
    phone: "",
    job_title: "",
    organization_id: null,
    status: "lead",
  });
});

it("edits the saved values", async () => {
  const saved = vi.fn(() => ana);
  await showContacts({ "PUT /api/contacts/5": saved });
  click("Edit Ana Silva");
  expect(screen.getByRole("dialog", { name: "Edit Ana Silva" })).toBeTruthy();
  await organizationsLoaded();
  expect(inDialog("Organization").value).toBe("7");
  fill("Organization", "9");
  await act(async () => click("Save"));
  expect(saved).toHaveBeenCalledExactlyOnceWith({
    name: "Ana Silva",
    email: "ana@acme.com",
    phone: "555 0100",
    job_title: "Buyer",
    organization_id: 9,
    status: "customer",
  });
});

it("edits a contact that has no organization", async () => {
  const saved = vi.fn(() => ben);
  await showContacts({ "PUT /api/contacts/6": saved });
  click("Edit Ben Okoro");
  await organizationsLoaded();
  expect(inDialog("Organization").value).toBe("");
  fill("Job title", "Owner");
  await act(async () => click("Save"));
  expect(saved).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ organization_id: null, job_title: "Owner" }),
  );
});

it.each([
  ["are loading", () => new Promise(() => {}), "Loading organizations…"],
  [
    "can't be loaded",
    () => new Response("", { status: 403 }),
    "Organizations can't be loaded, so this contact's organization stays as it is.",
  ],
])(
  "keeps the organization while organizations %s",
  async (_, answer, message) => {
    const saved = vi.fn(() => ana);
    await showContacts({
      [ORGANIZATIONS]: answer,
      "PUT /api/contacts/5": saved,
    });
    click("Edit Ana Silva");
    expect(await screen.findByText(message)).toBeTruthy();
    await act(async () => click("Save"));
    expect(saved).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ organization_id: 7 }),
    );
  },
);

it.each([
  ["is loading again", () => new Promise(() => {}), "Loading organizations…"],
  [
    "can't be loaded again",
    () => new Response("", { status: 403 }),
    "Organizations can't be loaded, so this contact's organization stays as it is.",
  ],
])(
  "keeps an organization missing from the earlier list while the list %s",
  async (_, secondAnswer, message) => {
    let loads = 0;
    const saved = vi.fn(() => ana);
    await showContacts({
      [ORGANIZATIONS]: () =>
        loads++ ? secondAnswer() : [{ id: 9, name: "Zenith" }],
      "PUT /api/contacts/5": saved,
    });
    click("Edit Ben Okoro");
    await organizationsLoaded();
    click("Cancel");
    click("Edit Ana Silva");
    expect(await screen.findByText(message)).toBeTruthy();
    await act(async () => click("Save"));
    expect(saved).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ organization_id: 7 }),
    );
  },
);

it("asks for a name", async () => {
  const saved = vi.fn(() => ana);
  await showContacts({ "PUT /api/contacts/5": saved });
  click("Edit Ana Silva");
  fill("Name", "  ");
  click("Save");
  expect(inDialog("Name").validationMessage).toBe("Enter a name.");
  expect(saved).not.toHaveBeenCalled();
});

it("leaves it to the app to refuse an email, and says why", async () => {
  const message = "Enter an email address, such as ana@example.com.";
  await showContacts({
    "PUT /api/contacts/5": Response.json({ detail: message }, { status: 422 }),
  });
  click("Edit Ana Silva");
  fill("Email", "ana");
  await act(async () => click("Save"));
  expect((await screen.findByRole("alert")).textContent).toBe(message);
});

it.each([
  [
    1,
    3,
    "Their 1 deal will stay, without a contact. Their 3 activities will be deleted.",
  ],
  [
    2,
    1,
    "Their 2 deals will stay, without a contact. Their 1 activity will be deleted.",
  ],
  [2, 0, "Their 2 deals will stay, without a contact."],
  [0, 2, "Their 2 activities will be deleted."],
  [0, 0, "Nothing else is linked to them."],
])(
  "says what a delete does with %i deals and %i activities",
  async (deals, activities, text) => {
    await showContacts({ "GET /api/contacts/5/links": { deals, activities } });
    click("Delete Ana Silva");
    expect(await screen.findByText(text)).toBeTruthy();
  },
);
