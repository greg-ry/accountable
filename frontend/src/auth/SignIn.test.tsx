import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setRefused } from "./refusal";
import { SignIn } from "./SignIn";

const signInWithPassword = vi.hoisted(() => vi.fn());
vi.mock("./supabase", () => ({
  supabase: { auth: { signInWithPassword } },
}));

beforeEach(() => {
  signInWithPassword.mockReset();
  setRefused(false);
});
afterEach(cleanup);

function submit() {
  render(<SignIn />);
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "sam@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "secret" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

it("sends the email and password, and waits with the button off", () => {
  signInWithPassword.mockReturnValue(new Promise(() => {}));
  submit();
  expect(signInWithPassword).toHaveBeenCalledWith({
    email: "sam@example.com",
    password: "secret",
  });
  expect(screen.getByRole<HTMLButtonElement>("button").disabled).toBe(true);
});

it.each([
  [
    "a wrong password",
    new AuthApiError("Invalid", 400, "invalid_credentials"),
    "Wrong email or password.",
  ],
  [
    "an unreachable service",
    new AuthRetryableFetchError("Failed to fetch", 0),
    "Can't reach the sign-in service. Try again.",
  ],
  [
    "any other error",
    new AuthApiError("Too many", 429, "over_request_rate_limit"),
    "Couldn't sign in. Try again.",
  ],
])("explains %s", async (_case, error, message) => {
  signInWithPassword.mockResolvedValue({ error });
  submit();
  expect((await screen.findByRole("alert")).textContent).toBe(message);
  expect(screen.getByRole<HTMLButtonElement>("button").disabled).toBe(false);
});

it("copes with an unexpected failure", async () => {
  signInWithPassword.mockRejectedValue(new Error("boom"));
  submit();
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Couldn't sign in. Try again.",
  );
});

it("says so when the last sign-in was refused, until the next try", () => {
  setRefused(true);
  signInWithPassword.mockReturnValue(new Promise(() => {}));
  submit();
  expect(screen.queryByRole("alert")).toBeNull();
  cleanup();
  render(<SignIn />);
  expect(screen.queryByRole("alert")).toBeNull();

  cleanup();
  setRefused(true);
  render(<SignIn />);
  expect(screen.getByRole("alert").textContent).toBe(
    "Your sign-in was not accepted. Sign in again.",
  );
});

it("offers no sign-up or password reset", () => {
  render(<SignIn />);
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getAllByRole("button")).toHaveLength(1);
});
