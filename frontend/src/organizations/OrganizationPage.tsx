import type { Organization } from "../api/types";
import { LinkedContacts } from "../contacts/LinkedContacts";
import { LinkedDeals } from "../deals/LinkedDeals";
import { Address } from "../ui/Address";
import { formatWebsite } from "../ui/format";
import { NONE } from "../ui/none";
import { RecordPage } from "../ui/RecordPage";
import { DeleteOrganization } from "./DeleteOrganization";
import { OrganizationDialog } from "./OrganizationDialog";

export function OrganizationPage() {
  return (
    <RecordPage<Organization>
      section="organizations"
      facts={(organization) => <Facts organization={organization} />}
      linked={({ id }) => (
        <>
          <LinkedContacts organizationId={id} />
          <LinkedDeals
            isLinked={({ organization }) => organization?.id === id}
            organizationId={id}
          />
        </>
      )}
      dialog={(organization, onClose) => (
        <OrganizationDialog organization={organization} onClose={onClose} />
      )}
      deleteDialog={(organization, listPage, onClose) => (
        <DeleteOrganization
          organization={organization}
          listPage={listPage}
          onClose={onClose}
        />
      )}
    />
  );
}

function Facts({ organization }: { organization: Organization }) {
  const { website, industry, notes } = organization;
  return (
    <>
      <dt>Website</dt>
      <dd>
        {website ? (
          // The API only saves http and https addresses.
          <a href={website} rel="noreferrer">
            <Address>{formatWebsite(website)}</Address>
          </a>
        ) : (
          NONE
        )}
      </dd>
      <dt>Industry</dt>
      <dd>{industry ?? NONE}</dd>
      <dt>Notes</dt>
      <dd className="lines">{notes ?? NONE}</dd>
    </>
  );
}
