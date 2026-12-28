import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { useRecord } from "../api/queries";
import type { Audit } from "../api/types";
import { sections } from "../sections";
import { AfterReload } from "./AfterReload";
import { AddedBy } from "./AddedBy";
import { History } from "./History";
import { NotFoundPage } from "./NotFoundPage";
import { PageState } from "./PageState";
import { PageTitle } from "./PageTitle";

type RecordPageProps<T> = {
  section: "organizations" | "contacts" | "deals";
  /** The terms and values that are the record's own, for its list of details. */
  facts(record: T): ReactNode;
  /** What is linked to this record, such as its deals and timeline, above its history. */
  linked?(record: T): ReactNode;
  dialog(record: T, onClose: () => void): ReactNode;
  deleteDialog(record: T, listPage: string, onClose: () => void): ReactNode;
};

/** A record's own page, for the address "/<section>/:id". */
export function RecordPage<T extends { name: string } & Audit>(
  props: RecordPageProps<T>,
) {
  const { id = "" } = useParams();
  if (!isRecordId(id)) return <NotFoundPage />;
  // The key gives each record its own state, so no open dialog carries over.
  return <RecordView key={id} id={id} {...props} />;
}

/** As the API has it: 1 to the largest number its database holds. */
const isRecordId = (id: string) =>
  /^[1-9]\d*$/.test(id) && Number(id) <= 2_147_483_647;

function RecordView<T extends { name: string } & Audit>({
  id,
  section,
  facts,
  linked,
  dialog,
  deleteDialog,
}: RecordPageProps<T> & { id: string }) {
  const path = `/api/${section}/${id}`;
  const { data: record, error } = useRecord<T>(path);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const problem = (
    <PageState
      error={error}
      missingText={
        <>
          This {section.slice(0, -1)} no longer exists.{" "}
          <Link to={`/${section}`}>Go to {section}</Link>
        </>
      }
    />
  );
  if (!record)
    return (
      <>
        <PageTitle
          page={sections.find(({ path }) => path === `/${section}`)!.label}
        />
        {problem}
      </>
    );

  return (
    <>
      <PageTitle page={record.name} />
      <div className="page-head">
        <h1>{record.name}</h1>
        <div className="page-actions">
          <button
            type="button"
            className="outlined"
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
          <button
            type="button"
            className="outlined"
            onClick={() => setDeleting(true)}
          >
            Delete
          </button>
        </div>
      </div>
      {/* Above what couldn't be reloaded, also if it is gone, or an open form would go with it. */}
      {error && problem}
      <div className="record">
        <section className="panel" aria-labelledby="details">
          <h2 id="details">Details</h2>
          <dl className="facts">
            {facts(record)}
            <AddedBy record={record} />
          </dl>
        </section>
        <div className="stack">
          {linked?.(record)}
          <History path={path} />
        </div>
      </div>
      {editing && (
        <AfterReload
          title={`Edit ${record.name}`}
          path={path}
          onClose={() => setEditing(false)}
        >
          {dialog(record, () => setEditing(false))}
        </AfterReload>
      )}
      {deleting &&
        deleteDialog(record, `/${section}`, () => setDeleting(false))}
    </>
  );
}
