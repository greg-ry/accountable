# Contacts

The people we deal with, including leads and customers.

## Record

Name, email, phone, job title, the organization they belong to, and a status: Lead, Qualified or Customer. Only the name and the status are required, and a new contact starts as a lead. A lead is a contact with the lead status, so there is no separate list of leads.

An email that isn't one is refused with "Enter an email address, such as ana@example.com."

The form's organization is a list by name, with None. While the list loads, the form says "Loading organizations…" in its place, and if it can't be loaded, "Organizations can't be loaded, so this contact's organization stays as it is." Saving then keeps the organization.

## Table

Name, organization, job title, email, status and who added it. It works as `docs/specs/tables.md` says. A choice of All, Lead, Qualified or Customer filters it, together with the search box. When the two leave no contact, it says "Nothing matches your search." A long email address wraps after the @ or before a dot. With no contacts, it says "No contacts yet. Add the first one."

## Page

Details (organization as a link, job title, email as a link that starts an email, phone, status, who added it and who last changed it), their deals, their timeline and their history. The deals are those where they are the main contact, in order of name, each linking to its page with its stage and value under it. With none, it says "No deals yet." "Add deal" starts a deal with this contact and their organization already chosen.

The timeline includes the contact's own activities, and the activities and stage changes of the deals where they are the main contact.

## Deleting

Their deals stay, without a contact, and the deals' histories say so. Their own activities are deleted. The dialog gives the numbers, such as "Their 1 deal will stay, without a contact. Their 3 activities will be deleted." With neither, it says "Nothing else is linked to them."
