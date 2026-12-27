import { useState } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useRecord } from "../api/queries";
import type { Organization } from "../api/types";
import { AddedBy } from "../ui/AddedBy";
import { History } from "../ui/History";
import { NotFoundPage } from "../ui/NotFoundPage";
import { PageState } from "../ui/PageState";
import { DeleteOrganization } from "./DeleteOrganization";
import { OrganizationDialog } from "./OrganizationDialog";

export function OrganizationPage() {
  const { id = "" } = useParams();
  if (!/^\d{1,9}$/.test(id)) return <NotFoundPage />;
  return <OrganizationRecord path={`/api/organizations/${id}`} />;
}

function OrganizationRecord({ path }: { path: string }) {
  const { data: organization, error } = useRecord<Organization>(path);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isGone = error instanceof ApiError && error.status === 404;
  const problem = (
    <PageState
      error={error}
      missingText={
        <>
          This organization no longer exists.{" "}
          <Link to="/organizations">Go to organizations</Link>
        </>
      }
    />
  );
  if (!organization || isGone) return problem;

  return (
    <>
      <div className="page-head">
        <h1>{organization.name}</h1>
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
      {/* Above what couldn't be reloaded, which may be out of date. */}
      {error && problem}
      <div className="record">
        <Details organization={organization} />
        <History path={path} />
      </div>
      {editing && (
        <OrganizationDialog
          organization={organization}
          onClose={() => setEditing(false)}
        />
      )}
      {deleting && (
        <DeleteOrganization
          organization={organization}
          listPage="/organizations"
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}

function Details({ organization }: { organization: Organization }) {
  const { website, industry, notes } = organization;
  const none = <span className="soft">none</span>;
  return (
    <section className="panel" aria-labelledby="details">
      <h2 id="details">Details</h2>
      <dl className="facts">
        <dt>Website</dt>
        <dd>
          {website ? (
            // The API only saves http and https addresses.
            <a href={website} rel="noreferrer">
              {website}
            </a>
          ) : (
            none
          )}
        </dd>
        <dt>Industry</dt>
        <dd>{industry ?? none}</dd>
        <dt>Notes</dt>
        <dd className="lines">{notes ?? none}</dd>
        <AddedBy record={organization} />
      </dl>
    </section>
  );
}
