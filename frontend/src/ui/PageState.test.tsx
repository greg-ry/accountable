import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ApiError } from "../api/client";
import { PageState } from "./PageState";

afterEach(cleanup);

const show = (error: Error | null) =>
  render(<PageState error={error} missingText="This deal no longer exists." />);

it("says it is loading while there is no error", () => {
  show(null);
  expect(screen.getByRole("status").textContent).toBe("Loading…");
});

it("says the record is gone on a 404", () => {
  show(new ApiError(404, "Not Found"));
  expect(screen.getByRole("alert").textContent).toBe(
    "This deal no longer exists.",
  );
});

it("shows the message of any other error", () => {
  show(new ApiError(0, "Can't reach Accountable."));
  expect(screen.getByRole("alert").textContent).toBe(
    "Can't reach Accountable.",
  );
});
