import { useState } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useRecord } from "../api/queries";
import type { Organization } from "../api/types";
import { AddedBy } from "../ui/AddedBy";
import { formatWebsite } from "../ui/format";
import { History } from "../ui/History";
import { NotFoundPage } from "../ui/NotFoundPage";
import { PageState } from "../ui/PageState";
import { DeleteOrganization } from "./DeleteOrganization";
import { OrganizationDialog } from "./OrganizationDialog";

export function OrganizationPage() {
  const { id = "" } = useParams();
  if (!isRecordId(id)) return <NotFoundPage />;
  // The key gives each record its own state, so no open dialog carries over.
  return <OrganizationRecord key={id} path={`/api/organizations/${id}`} />;
}

/** As the API has it: 1 to the largest number its database holds. */
const isRecordId = (id: string) =>
  /^[1-9]\d*$/.test(id) && Number(id) <= 2_147_483_647;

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
              {formatWebsite(website)}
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
