import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { LinkedList } from "./LinkedList";

afterEach(cleanup);

const ITEMS = [
  { id: 2, to: "/deals/2", name: "zoo tickets", detail: "New, $5" },
  { id: 1, to: "/deals/1", name: "Audit" },
];

function show(props: Partial<Parameters<typeof LinkedList>[0]> = {}) {
  render(
    <LinkedList
      title="Deals"
      emptyText="No deals yet."
      items={[]}
      {...props}
    />,
    { wrapper: MemoryRouter },
  );
}

it("lists each item by name, as a link with its detail", () => {
  show({ items: ITEMS });
  expect(screen.getByRole("region", { name: "Deals" })).toBeTruthy();
  const links = screen.getAllByRole("link");
  expect(links.map((link) => link.textContent)).toEqual([
    "Audit",
    "zoo tickets",
  ]);
  expect(links[0].getAttribute("href")).toBe("/deals/1");
  const items = screen.getAllByRole("listitem");
  expect(items[0].textContent).toBe("Audit");
  expect(items[1].textContent).toBe("zoo ticketsNew, $5");
  expect(screen.queryByText("No deals yet.")).toBeNull();
});

it("says when there are none, and has no button without a label", () => {
  show();
  expect(screen.getByText("No deals yet.")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("adds with its button", () => {
  const onAdd = vi.fn();
  show({ addLabel: "Add deal", onAdd });
  fireEvent.click(screen.getByRole("button", { name: "Add deal" }));
  expect(onAdd).toHaveBeenCalledOnce();
});

it("doesn't say there are none while they load or when they can't be loaded", () => {
  show({ items: undefined });
  expect(screen.getByRole("status").textContent).toBe("Loading…");
  expect(screen.queryByText("No deals yet.")).toBeNull();
  cleanup();
  show({ items: undefined, error: new ApiError(500, "It broke.") });
  expect(screen.getByRole("alert").textContent).toBe("It broke.");
  expect(screen.queryByText("No deals yet.")).toBeNull();
});

it("keeps what it had, with a message above, when a reload fails", () => {
  show({ items: ITEMS, error: new ApiError(500, "It broke.") });
  const message = screen.getByRole("alert");
  const link = screen.getByRole("link", { name: "Audit" });
  expect(message.compareDocumentPosition(link)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
});
