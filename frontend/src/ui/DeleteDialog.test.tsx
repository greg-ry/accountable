import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useState, type ReactElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { DeleteDialog } from "./DeleteDialog";

const consequence = vi.fn<() => Promise<string>>();
const onDelete = vi.fn<() => Promise<void>>();
const onClose = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  consequence.mockResolvedValue("Its 2 contacts will stay.");
});
afterEach(cleanup);

const dialog = () => (
  <DeleteDialog
    name="Acme"
    consequence={() => consequence()}
    onDelete={onDelete}
    onClose={onClose}
  />
);
const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });

async function showLoaded() {
  render(dialog());
  await screen.findByText("Its 2 contacts will stay.");
}

it("names the record, and waits for the consequence before Delete works", async () => {
  let load!: (text: string) => void;
  consequence.mockReturnValue(new Promise((resolve) => (load = resolve)));
  render(dialog());
  expect(screen.getByRole("dialog", { name: "Delete Acme?" })).toBeTruthy();
  expect(screen.getByText("Loading…")).toBeTruthy();
  expect(button("Delete").disabled).toBe(true);
  expect(document.activeElement).toBe(button("Cancel"));

  await act(async () => load("Its 2 contacts will stay."));
  expect(screen.getByText("Its 2 contacts will stay.")).toBeTruthy();
  expect(screen.queryByText("Loading…")).toBeNull();
  expect(button("Delete").disabled).toBe(false);
  expect(document.activeElement).toBe(button("Cancel"));
});

it("keeps Delete off when the consequence can't load", async () => {
  consequence.mockRejectedValue(new ApiError(404, "It is gone."));
  render(dialog());
  expect((await screen.findByRole("alert")).textContent).toBe("It is gone.");
  expect(screen.queryByText("Loading…")).toBeNull();
  expect(button("Delete").disabled).toBe(true);
});

it("asks for the consequence once, however often its parent renders", async () => {
  const { rerender } = render(dialog());
  await screen.findByText("Its 2 contacts will stay.");
  rerender(dialog());
  expect(consequence).toHaveBeenCalledOnce();
});

it("marks the button that deletes, so it doesn't look like Save", async () => {
  await showLoaded();
  expect(button("Delete").className).toBe("danger");
});

it("deletes nothing on Cancel", async () => {
  await showLoaded();
  fireEvent.click(button("Cancel"));
  expect(onClose).toHaveBeenCalledOnce();
  expect(onDelete).not.toHaveBeenCalled();
});

it("deletes once for two quick clicks, ignores Escape meanwhile, then closes", async () => {
  let finish = () => {};
  onDelete.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await showLoaded();
  fireEvent.click(button("Delete"));
  fireEvent.click(button("Delete"));
  const element = screen.getByRole("dialog");
  fireEvent(element, createEvent("cancel", element, { cancelable: true }));
  expect(onDelete).toHaveBeenCalledOnce();
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => finish());
  expect(onClose).toHaveBeenCalledOnce();
});

it("doesn't close or move focus once its page has gone", async () => {
  let finish = () => {};
  onDelete.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await showLoaded();
  fireEvent.click(button("Delete"));
  cleanup();
  render(
    <main>
      <input />
    </main>,
  );
  await act(async () => finish());
  expect(onClose).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(document.body);
});

it("stays open and says why when a delete fails", async () => {
  onDelete.mockRejectedValue(new ApiError(500, "Something went wrong."));
  await showLoaded();
  fireEvent.click(button("Delete"));
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Something went wrong.",
  );
  expect(button("Delete").disabled).toBe(false);
  expect(onClose).not.toHaveBeenCalled();
});

it("keeps focus on Delete when a delete fails", async () => {
  onDelete.mockRejectedValue(new ApiError(500, "Something went wrong."));
  await showLoaded();
  button("Delete").focus();
  fireEvent.click(button("Delete"));
  // A browser takes focus off a disabled button, but jsdom doesn't.
  expect(button("Delete").disabled).toBe(false);
  expect(button("Delete").getAttribute("aria-disabled")).toBe("true");
  await screen.findByRole("alert");
  expect(document.activeElement).toBe(button("Delete"));
  expect(button("Delete").getAttribute("aria-disabled")).toBe("false");
});

/** The dialog on a page whose Delete button stays, as when the list couldn't be loaded again. */
function PageWithDialog({ onDeleted }: { onDeleted?(): void }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <main>
      <input aria-label="Search" />
      <button type="button" onClick={() => setIsOpen(true)}>
        Delete Acme
      </button>
      {isOpen && (
        <DeleteDialog
          name="Acme"
          consequence={() => consequence()}
          onDelete={onDelete}
          onDeleted={onDeleted}
          onClose={() => setIsOpen(false)}
        />
      )}
    </main>
  );
}

async function deleteFrom(page: ReactElement) {
  render(page);
  button("Delete Acme").focus();
  fireEvent.click(button("Delete Acme"));
  await screen.findByText("Its 2 contacts will stay.");
  onDelete.mockResolvedValue();
  await act(async () => fireEvent.click(button("Delete")));
  expect(screen.queryByRole("dialog")).toBeNull();
}

it("moves the keyboard to the first control after a delete, though its button is still there", async () => {
  await deleteFrom(<PageWithDialog />);
  expect(document.activeElement).toBe(screen.getByLabelText("Search"));
});

it("lets its parent place the keyboard instead", async () => {
  const onDeleted = vi.fn();
  await deleteFrom(<PageWithDialog onDeleted={onDeleted} />);
  expect(onDeleted).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(button("Delete Acme"));
});
