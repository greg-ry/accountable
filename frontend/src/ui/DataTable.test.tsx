import {
  cleanup,
  fireEvent,
  render as renderAlone,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { DataTable, type Column } from "./DataTable";
import { formatMoney } from "./format";

afterEach(cleanup);

const render = (table: ReactElement) =>
  renderAlone(table, { wrapper: MemoryRouter });

type Row = { id: number; name: string; city: string | null; value: number };

const ROWS: Row[] = [
  { id: 1, name: "banana", city: "Oslo", value: 10 },
  { id: 2, name: "Acme", city: null, value: 2 },
  { id: 3, name: "Cobalt", city: "", value: 12500 },
  { id: 4, name: "Delta", city: "Bergen", value: 300 },
];

const COLUMNS: Column<Row>[] = [
  {
    id: "name",
    header: "Name",
    value: (row) => row.name,
    cell: (row) => <a href={`#${row.id}`}>{row.name}</a>,
  },
  { id: "city", header: "City", value: (row) => row.city },
  {
    id: "value",
    header: "Value",
    value: (row) => row.value,
    cell: (row) => <b>{formatMoney(row.value)}, late</b>,
    numeric: true,
  },
];

function show(rows = ROWS) {
  const actions = { onAdd: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  render(
    <DataTable
      label="Companies"
      rows={rows}
      columns={COLUMNS}
      addLabel="Add company"
      nameOf={(row) => row.name}
      emptyText="No companies yet."
      filter={{ control: <span>Filter</span>, keeps: () => true }}
      {...actions}
    />,
  );
  return actions;
}

const names = () => screen.queryAllByRole("link").map((a) => a.textContent);
const heading = (name: string) =>
  screen.getByRole("columnheader", { name: new RegExp(name) });
const clickHeading = (name: string) =>
  fireEvent.click(within(heading(name)).getByRole("button"));
const search = (text: string) =>
  fireEvent.change(screen.getByLabelText("Search companies"), {
    target: { value: text },
  });

it("starts sorted by the first column, ignoring case", () => {
  show();
  expect(names()).toEqual(["Acme", "banana", "Cobalt", "Delta"]);
  expect(heading("Name").getAttribute("aria-sort")).toBe("ascending");
  expect(heading("Value").hasAttribute("aria-sort")).toBe(false);
});

it("sorts numbers as numbers: up, down, then up again", () => {
  show();
  clickHeading("Value");
  expect(names()).toEqual(["Acme", "banana", "Delta", "Cobalt"]);
  expect(heading("Value").getAttribute("aria-sort")).toBe("ascending");
  expect(heading("Name").hasAttribute("aria-sort")).toBe(false);
  clickHeading("Value");
  expect(names()).toEqual(["Cobalt", "Delta", "banana", "Acme"]);
  expect(heading("Value").getAttribute("aria-sort")).toBe("descending");
  clickHeading("Value");
  expect(heading("Value").getAttribute("aria-sort")).toBe("ascending");
});

it("puts empty values last both ways", () => {
  show();
  clickHeading("City");
  expect(names()).toEqual(["Delta", "banana", "Acme", "Cobalt"]);
  clickHeading("City");
  expect(names()).toEqual(["banana", "Delta", "Acme", "Cobalt"]);
});

it.each([
  ["any case", "ACM", ["Acme"]],
  ["spaces around it", " acme ", ["Acme"]],
  ["another column", "berg", ["Delta"]],
  ["money as shown", "$12,500", ["Cobalt"]],
  ["text in two pieces", "300, late", ["Delta"]],
])("searches by %s", (_case, text, found) => {
  show();
  search(text);
  expect(names()).toEqual(found);
});

it("searches a column that is empty in every row by what its cells show", () => {
  render(
    <DataTable
      label="Companies"
      rows={ROWS}
      columns={[
        ...COLUMNS.slice(0, 1),
        { id: "none", header: "Owner", value: () => null, cell: () => "None" },
      ]}
      addLabel="Add company"
      nameOf={(row) => row.name}
      emptyText=""
      onAdd={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
    />,
  );
  search("none");
  expect(names()).toHaveLength(4);
});

it("searches a column's searchText instead of the value it sorts by", () => {
  render(
    <DataTable
      label="Companies"
      rows={ROWS}
      columns={[
        ...COLUMNS.slice(0, 1),
        {
          id: "size",
          header: "Size",
          value: (row) => row.value,
          searchText: (row) => (row.value > 100 ? "Large" : "Small"),
        },
      ]}
      addLabel="Add company"
      nameOf={(row) => row.name}
      emptyText=""
      onAdd={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
    />,
  );
  search("large");
  expect(names()).toEqual(["Cobalt", "Delta"]);
  search("12500");
  expect(names()).toEqual([]);
});

it("says when nothing matches, until the search is cleared", () => {
  show();
  search("zzz");
  expect(screen.getByRole("status").textContent).toBe(
    "Nothing matches your search.",
  );
  expect(names()).toEqual([]);
  search("");
  expect(names()).toHaveLength(4);
  expect(screen.getByRole("status").textContent).toBe("");
});

it("says when there are no rows", () => {
  show([]);
  expect(screen.getByRole("status").textContent).toBe("No companies yet.");
  expect(screen.queryByRole("table")).toBeNull();
});

it("adds, and edits and deletes the row whose button was clicked", () => {
  const { onAdd, onEdit, onDelete } = show();
  fireEvent.click(screen.getByRole("button", { name: "Add company" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit Acme" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete Delta" }));
  expect(onAdd).toHaveBeenCalledOnce();
  expect(onEdit).toHaveBeenCalledExactlyOnceWith(ROWS[1]);
  expect(onDelete).toHaveBeenCalledExactlyOnceWith(ROWS[3]);
});

it("names the table and shows the filter", () => {
  show();
  expect(screen.getByRole("table", { name: "Companies" })).toBeTruthy();
  expect(screen.getByText("Filter")).toBeTruthy();
});
