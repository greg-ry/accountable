import type { UseQueryResult } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { AfterReload } from "./AfterReload";
import { DataTable, type Column, type Filter } from "./DataTable";
import { PageState } from "./PageState";
import { PageTitle } from "./PageTitle";

type TablePageProps<T> = {
  title: string;
  records: UseQueryResult<T[]>;
  columns: Column<T>[];
  addLabel: string;
  emptyText: string;
  filter?: Filter<T>;
  /** Adds a record, or edits the one it is given. */
  dialog(record: T | undefined, onClose: () => void): ReactNode;
  deleteDialog(record: T, onClose: () => void): ReactNode;
};

/** A section's table, with its dialogs to add, edit and delete. */
export function TablePage<T extends { id: number; name: string }>({
  title,
  records: { data, error },
  columns,
  addLabel,
  emptyText,
  filter,
  dialog,
  deleteDialog,
}: TablePageProps<T>) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<T>();
  const [deleting, setDeleting] = useState<T>();

  return (
    <>
      <PageTitle page={title} />
      <h1>{title}</h1>
      <div className="panel">
        {/* Also above a table that couldn't be reloaded, which may be out of date. */}
        {(error || !data) && (
          <PageState error={error} missingText="Page not found." />
        )}
        {data && (
          <DataTable
            label={title}
            rows={data}
            columns={columns}
            filter={filter}
            addLabel={addLabel}
            onAdd={() => setAdding(true)}
            onEdit={(row) => setEditing(row)}
            onDelete={(row) => setDeleting(row)}
            nameOf={({ name }) => name}
            emptyText={emptyText}
          />
        )}
      </div>
      {adding && dialog(undefined, () => setAdding(false))}
      {editing && (
        <AfterReload
          title={`Edit ${editing.name}`}
          onClose={() => setEditing(undefined)}
        >
          {dialog(data?.find(({ id }) => id === editing.id) ?? editing, () =>
            setEditing(undefined),
          )}
        </AfterReload>
      )}
      {deleting && deleteDialog(deleting, () => setDeleting(undefined))}
    </>
  );
}
