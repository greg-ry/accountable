import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { RecordDialog } from "./RecordDialog";

const onSave = vi.fn<(form: FormData) => Promise<void>>();
const onClose = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  render(
    <RecordDialog title="Add deal" onSave={onSave} onClose={onClose}>
      <label>
        Name
        <input name="name" />
      </label>
    </RecordDialog>,
  );
  fireEvent.change(nameInput(), { target: { value: "Fleet tracking" } });
});
afterEach(cleanup);

const nameInput = () => screen.getByLabelText<HTMLInputElement>("Name");
const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
const submit = () => fireEvent.submit(nameInput().form!);
const escape = () => {
  const dialog = screen.getByRole("dialog");
  fireEvent(dialog, createEvent("cancel", dialog, { cancelable: true }));
};

it("saves once for two quick submits, then closes", async () => {
  let finish = () => {};
  onSave.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  submit();
  submit();
  expect(onSave).toHaveBeenCalledOnce();
  expect(onSave.mock.calls[0][0].get("name")).toBe("Fleet tracking");
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => finish());
  expect(onClose).toHaveBeenCalledOnce();
});

it("ignores Save, Escape and Cancel while it saves", () => {
  onSave.mockReturnValue(new Promise(() => {}));
  submit();
  expect(button("Save").getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(button("Save"));
  expect(onSave).toHaveBeenCalledOnce();
  expect(button("Cancel").disabled).toBe(true);
  escape();
  expect(onClose).not.toHaveBeenCalled();
});

it("keeps what was typed when a save fails, says why, and can try again", async () => {
  onSave.mockRejectedValueOnce(new ApiError(409, "It was deleted."));
  submit();
  expect((await screen.findByRole("alert")).textContent).toBe(
    "It was deleted.",
  );
  expect(nameInput().value).toBe("Fleet tracking");
  expect(onClose).not.toHaveBeenCalled();

  onSave.mockResolvedValueOnce();
  await act(async () => submit());
  expect(onSave).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(onClose).toHaveBeenCalledOnce();
});

it("keeps focus on Save when a save fails", async () => {
  onSave.mockRejectedValue(new ApiError(409, "It was deleted."));
  button("Save").focus();
  fireEvent.click(button("Save"));
  // A browser takes focus off a disabled button, but jsdom doesn't.
  expect(button("Save").disabled).toBe(false);
  await screen.findByRole("alert");
  expect(document.activeElement).toBe(button("Save"));
  expect(button("Save").getAttribute("aria-disabled")).toBe("false");
});

it.each([
  ["Escape", escape],
  ["Cancel", () => fireEvent.click(button("Cancel"))],
])("closes on %s without saving", (_case, leave) => {
  leave();
  expect(onClose).toHaveBeenCalledOnce();
  expect(onSave).not.toHaveBeenCalled();
});
