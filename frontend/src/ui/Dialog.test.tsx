import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { StrictMode, useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { Dialog } from "./Dialog";

afterEach(cleanup);

const soon = () => new Promise((resolve) => setTimeout(resolve, 5));

function Page({ onClose = () => {} }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  function close() {
    onClose();
    setOpen(false);
  }
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && (
        <Dialog title="Add deal" onClose={close}>
          <input aria-label="Name" />
        </Dialog>
      )}
    </>
  );
}

function open() {
  const opener = screen.getByRole("button", { name: "Open" });
  opener.focus();
  fireEvent.click(opener);
  return opener;
}

it("is named by its title, and stays open under Strict Mode", async () => {
  const onClose = vi.fn();
  render(<Page onClose={onClose} />, { wrapper: StrictMode });
  open();
  await soon();
  expect(screen.getByRole("dialog", { name: "Add deal" })).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
});

it("gives focus back to what opened it", () => {
  render(<Page />);
  const opener = open();
  expect(document.activeElement).toBe(screen.getByLabelText("Name"));
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(opener);
});

it("asks to close on Escape, and leaves closing to its parent", () => {
  const onClose = vi.fn();
  render(
    <Dialog title="Add deal" onClose={onClose}>
      text
    </Dialog>,
  );
  const dialog = screen.getByRole("dialog");
  const escape = createEvent("cancel", dialog, { cancelable: true });
  fireEvent(dialog, escape);
  expect(escape.defaultPrevented).toBe(true);
  expect(onClose).toHaveBeenCalledOnce();
});

it("stays open when the browser closes it and its parent doesn't", async () => {
  const onClose = vi.fn();
  render(
    <Dialog title="Add deal" onClose={onClose}>
      text
    </Dialog>,
  );
  screen.getByRole<HTMLDialogElement>("dialog").close();
  await soon();
  expect(screen.getByRole<HTMLDialogElement>("dialog").open).toBe(true);
  expect(onClose).toHaveBeenCalledOnce();
});
