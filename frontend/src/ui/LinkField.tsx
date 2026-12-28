import { useState } from "react";
import { useRecord } from "../api/queries";
import type { Ref } from "../api/types";

const LABELS = { organization: "Organization", contact: "Contact" };

/** Chooses the organization or contact that a record is linked to, by name. */
export function LinkField({
  kind,
  owner,
  chosen: chosenAtFirst,
  className,
}: {
  kind: "organization" | "contact";
  /** What the form saves. */
  owner: "contact" | "deal";
  /** Only to begin with, as it can go from the record while the form is open. */
  chosen?: number;
  className?: string;
}) {
  const [chosen, setChosen] = useState(chosenAtFirst);
  const {
    data: records,
    error,
    isFetchedAfterMount,
  } = useRecord<Ref[]>(`/api/${kind}s`);
  // Deleted, or added after a list from before this form was loaded.
  const isMissing =
    chosen !== undefined && !records?.some(({ id }) => id === chosen);

  if (!records || (isMissing && (!isFetchedAfterMount || error)))
    return (
      <div className={className}>
        {/* Saved as it is, as there is no list to choose from. */}
        <input type="hidden" name={`${kind}_id`} value={chosen ?? ""} />
        {error ? (
          <p role="alert">
            {LABELS[kind]}s can't be loaded, so this {owner}'s {kind} stays as
            it is.
          </p>
        ) : (
          <p role="status">Loading {kind}s…</p>
        )}
      </div>
    );

  return (
    <label className={className}>
      {LABELS[kind]}
      <select
        name={`${kind}_id`}
        value={chosen ?? ""}
        onChange={({ target }) => setChosen(Number(target.value) || undefined)}
        // On every render, as the list can change too.
        ref={(select) =>
          select?.setCustomValidity(
            isMissing ? `That ${kind} no longer exists. Choose another.` : "",
          )
        }
      >
        <option value="">None</option>
        {/* Without it the select would say None, and save that. */}
        {isMissing && <option value={chosen}>Deleted {kind}</option>}
        {[...records]
          .sort((a, b) => a.name.localeCompare(b.name, "en"))
          .map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
      </select>
    </label>
  );
}

/** What a LinkField in the form chose, for the API. */
export const linkIn = (form: FormData, kind: "organization" | "contact") =>
  Number(form.get(`${kind}_id`)) || null;
