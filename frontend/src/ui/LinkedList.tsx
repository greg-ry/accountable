import { useId, type ReactNode } from "react";
import { Link } from "react-router";
import { PageState } from "./PageState";
import "./ui.css";

/** On a record's page: the records of one kind that are linked to it, by name. */
export function LinkedList({
  title,
  emptyText,
  items,
  error = null,
  addLabel,
  onAdd,
}: {
  title: string;
  emptyText: string;
  /** Undefined until they have loaded. */
  items:
    { id: number; to: string; name: string; detail?: ReactNode }[] | undefined;
  error?: Error | null;
  addLabel?: string;
  onAdd?(): void;
}) {
  const headingId = useId();
  return (
    <section className="panel" aria-labelledby={headingId}>
      <div className="panel-head">
        <h2 id={headingId}>{title}</h2>
        {addLabel && (
          <button type="button" onClick={onAdd}>
            {addLabel}
          </button>
        )}
      </div>
      {(error || !items) && (
        <PageState error={error} missingText="Page not found." />
      )}
      {items?.length === 0 && <p className="soft">{emptyText}</p>}
      <ul className="entries">
        {[...(items ?? [])]
          .sort((a, b) => a.name.localeCompare(b.name, "en"))
          .map(({ id, to, name, detail }) => (
            <li key={id}>
              <p>
                <Link to={to}>{name}</Link>
              </p>
              {detail && <p className="soft">{detail}</p>}
            </li>
          ))}
      </ul>
    </section>
  );
}
