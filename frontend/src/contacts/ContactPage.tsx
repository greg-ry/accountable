import { Timeline } from "../activities/Timeline";
import { statusLabels } from "../api/labels";
import type { Contact } from "../api/types";
import { LinkedDeals } from "../deals/LinkedDeals";
import { Address } from "../ui/Address";
import { NONE } from "../ui/none";
import { RecordLink } from "../ui/RecordLink";
import { RecordPage } from "../ui/RecordPage";
import { ContactDialog } from "./ContactDialog";
import { DeleteContact } from "./DeleteContact";

export function ContactPage() {
  return (
    <RecordPage<Contact>
      section="contacts"
      facts={(contact) => <Facts contact={contact} />}
      linked={({ id, organization }) => (
        <>
          <LinkedDeals
            isLinked={({ contact }) => contact?.id === id}
            contactId={id}
            organizationId={organization?.id}
          />
          <Timeline path={`/api/contacts/${id}`} />
        </>
      )}
      dialog={(contact, onClose) => (
        <ContactDialog contact={contact} onClose={onClose} />
      )}
      deleteDialog={(contact, listPage, onClose) => (
        <DeleteContact
          contact={contact}
          listPage={listPage}
          onClose={onClose}
        />
      )}
    />
  );
}

function Facts({ contact }: { contact: Contact }) {
  const { organization, job_title, email, phone, status } = contact;
  return (
    <>
      <dt>Organization</dt>
      <dd>
        <RecordLink section="organizations" record={organization} />
      </dd>
      <dt>Job title</dt>
      <dd>{job_title ?? NONE}</dd>
      <dt>Email</dt>
      <dd>
        {email ? (
          <a href={mailto(email)}>
            <Address>{email}</Address>
          </a>
        ) : (
          NONE
        )}
      </dd>
      <dt>Phone</dt>
      <dd>{phone ?? NONE}</dd>
      <dt>Status</dt>
      <dd>{statusLabels[status]}</dd>
    </>
  );
}

// Encoded, or a ? or & in the address would add a subject or a recipient.
const mailto = (email: string) =>
  `mailto:${encodeURIComponent(email).replace("%40", "@")}`;
