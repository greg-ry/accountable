import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { AddedBy } from "./AddedBy";
import { formatDay, formatDateTime } from "./format";

afterEach(cleanup);

it("writes a change today without a capital, after the name", () => {
  const now = new Date().toISOString();
  render(
    <dl>
      <AddedBy
        record={{
          added_by: "Bo Example",
          added_at: now,
          changed_by: "Cy Example",
          changed_at: now,
        }}
      />
    </dl>,
  );
  expect(screen.getAllByRole("definition")[1].textContent).toMatch(
    /^Cy Example, today, /,
  );
});

it("says who added a record and when, and who last changed it", () => {
  const record = {
    added_by: "Bo Example",
    added_at: "2026-03-01T10:00:00Z",
    changed_by: "Cy Example",
    changed_at: "2026-03-02T10:00:00Z",
  };
  render(
    <dl>
      <AddedBy record={record} />
    </dl>,
  );
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Added",
    "Last changed",
  ]);
  expect(
    screen.getAllByRole("definition").map((value) => value.textContent),
  ).toEqual([
    `Bo Example, ${formatDay(record.added_at)}`,
    `Cy Example, ${formatDateTime(record.changed_at, new Date())}`,
  ]);
});
