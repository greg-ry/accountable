import { useRecord } from "../api/queries";
import type { Ref } from "../api/types";

const LABELS = { organization: "Organization", contact: "Contact" };

/** Chooses the organization or contact that a record is linked to, by name. */
export function LinkField({
  kind,
  owner,
  chosen,
  className,
}: {
  kind: "organization" | "contact";
  /** What the form saves. */
  owner: "contact" | "deal";
  chosen?: number;
  className?: string;
}) {
  const {
    data: records,
    error,
    isFetching,
  } = useRecord<Ref[]>(`/api/${kind}s`);
  // A list loaded earlier can lack the chosen one, and the select would then say none.
  const isMissing =
    chosen !== undefined && !records?.some(({ id }) => id === chosen);

  if (!records || (isMissing && (isFetching || error)))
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
      <select name={`${kind}_id`} defaultValue={chosen ?? ""}>
        <option value="">None</option>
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
