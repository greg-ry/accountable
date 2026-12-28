import {
  columnFilteringFeature,
  createFilteredRowModel,
  createSortedRowModel,
  functionalUpdate,
  globalFilteringFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type Header,
  type SortingState,
} from "@tanstack/react-table";
import {
  isValidElement,
  useMemo,
  type ReactNode,
  type ThHTMLAttributes,
} from "react";
import "./ui.css";
import { useInAddress } from "./useInAddress";

type Value = string | number | null;

export type Column<T> = {
  id: string;
  header: string;
  /** Sorts the column, and is searched along with the text in the cell. */
  value(row: T): Value;
  cell?(row: T): ReactNode;
  /** Searched instead, when `value` is only an order to sort by. */
  searchText?(row: T): string;
  /** Right-aligned, in the font for numbers. */
  numeric?: boolean;
};

type DataTableProps<T> = {
  label: string;
  rows: T[];
  columns: Column<T>[];
  addLabel: string;
  onAdd(): void;
  onEdit(row: T): void;
  onDelete(row: T): void;
  nameOf(row: T): string;
  emptyText: string;
  filter?: Filter<T>;
};

/** A choice beside the search box. Rows it doesn't keep are still records, so no `emptyText`. */
export type Filter<T> = { control: ReactNode; keeps(row: T): boolean };

const features = tableFeatures({
  columnFilteringFeature, // the search needs it
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
});
type Features = typeof features;

export function DataTable<T extends { id: number }>({
  label,
  rows,
  columns,
  addLabel,
  onAdd,
  onEdit,
  onDelete,
  nameOf,
  emptyText,
  filter,
}: DataTableProps<T>) {
  const [search, setSearch] = useInAddress("search");
  const [sorting, setSorting] = useSorting(columns);
  const columnDefs = useMemo(() => columns.map(toColumnDef), [columns]);
  const columnById = new Map(columns.map((column) => [column.id, column]));
  const table = useTable<Features, T>({
    features,
    columns: columnDefs,
    data: filter ? rows.filter(filter.keeps) : rows,
    getRowId: (row) => String(row.id),
    enableSortingRemoval: false,
    state: { globalFilter: search.trim().toLowerCase(), sorting },
    onSortingChange: (next) => setSorting(functionalUpdate(next, sorting)),
    getColumnCanGlobalFilter: () => true,
    globalFilterFn: (row, columnId, wanted: string) =>
      textOf(columnById.get(columnId)!, row.original).includes(wanted),
  });
  const shownRows = table.getRowModel().rows;
  const searchLabel = `Search ${label.toLowerCase()}`;

  return (
    <>
      <div className="table-tools">
        <input
          type="search"
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {filter?.control}
        <button type="button" onClick={onAdd}>
          {addLabel}
        </button>
      </div>
      {shownRows.length > 0 && (
        <table className="data-table" aria-label={label}>
          <thead>
            <tr>
              {table.getFlatHeaders().map((header) => (
                <Heading
                  key={header.id}
                  header={header}
                  className={classFor(columnById.get(header.id)!)}
                />
              ))}
              <td />
            </tr>
          </thead>
          <tbody>
            {shownRows.map(({ id, original: row }) => (
              <tr key={id}>
                {columns.map((column) => (
                  <td key={column.id} className={classFor(column)}>
                    {column.numeric ? (
                      contentOf(column, row)
                    ) : (
                      <TextCell>{contentOf(column, row)}</TextCell>
                    )}
                  </td>
                ))}
                <td className="row-actions">
                  <button
                    type="button"
                    className="quiet"
                    aria-label={`Edit ${nameOf(row)}`}
                    onClick={() => onEdit(row)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="quiet"
                    aria-label={`Delete ${nameOf(row)}`}
                    onClick={() => onDelete(row)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {/* Always here, so that a screen reader notices when it changes. */}
      <p role="status">
        {rows.length === 0
          ? emptyText
          : shownRows.length === 0 && "Nothing matches your search."}
      </p>
    </>
  );
}

function TextCell({ children }: { children: ReactNode }) {
  const hasLongWord = /\S{21}/.test(textIn(children));
  return (
    <div className={hasLongWord ? "cell long-word" : "cell"}>{children}</div>
  );
}

/** In the address as "value", or "-value" for down. By the first column if it isn't there. */
function useSorting<T>(
  columns: Column<T>[],
): [SortingState, (next: SortingState) => void] {
  const [inAddress, setInAddress] = useInAddress("sort");
  const desc = inAddress.startsWith("-");
  const id = inAddress.slice(desc ? 1 : 0);
  const isKnown = columns.some((column) => column.id === id);
  return [
    [isKnown ? { id, desc } : { id: columns[0].id, desc: false }],
    ([{ id, desc }]) => setInAddress(desc ? `-${id}` : id),
  ];
}

const SORT_ARROWS = { asc: "↑", desc: "↓" };
const ARIA_SORT = { asc: "ascending", desc: "descending" } as const;

function Heading<T extends { id: number }>({
  header,
  ...attributes
}: { header: Header<Features, T> } & ThHTMLAttributes<HTMLTableCellElement>) {
  const { column } = header;
  const sorted = column.getIsSorted();
  return (
    <th {...attributes} aria-sort={sorted ? ARIA_SORT[sorted] : undefined}>
      <button
        type="button"
        className="quiet"
        onClick={() => column.toggleSorting()}
      >
        {column.columnDef.header as string}
        {sorted && <span aria-hidden="true"> {SORT_ARROWS[sorted]}</span>}
      </button>
    </th>
  );
}

function toColumnDef<T extends { id: number }>(
  column: Column<T>,
): ColumnDef<Features, T> {
  return {
    id: column.id,
    header: column.header,
    // Only undefined counts as empty for sortUndefined.
    accessorFn: (row) => {
      const value = column.value(row);
      return value === null || value === "" ? undefined : value;
    },
    sortFn: (a, b, id) => compare(a.getValue(id), b.getValue(id)),
    sortUndefined: "last",
    sortDescFirst: false,
  };
}

function compare(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "en", { sensitivity: "accent" });
}

const classFor = <T,>(column: Column<T>) =>
  column.numeric ? "number" : undefined;

const contentOf = <T,>(column: Column<T>, row: T): ReactNode =>
  column.cell ? column.cell(row) : column.value(row);

function textOf<T>(column: Column<T>, row: T): string {
  const texts = column.searchText
    ? [column.searchText(row)]
    : [column.value(row) ?? "", textIn(contentOf(column, row))];
  return texts.join("\n").toLowerCase();
}

// shortcut: sees text passed as children, not text a component makes from other
// props. Such a column's `value` or `searchText` has to be the text shown.
function textIn(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(textIn).join("");
  if (isValidElement<{ children?: ReactNode }>(node))
    return textIn(node.props.children);
  return typeof node === "string" || typeof node === "number"
    ? String(node)
    : "";
}
