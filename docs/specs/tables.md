# Tables, forms and messages

## Tables

Organizations, Contacts and Deals each have a table with:

- A search box that filters it as you type, by anything shown in a row, ignoring case. With no match, it says "Nothing matches your search."
- Headings that sort when clicked, up and then down. An arrow shows which way. Empty values come last.
- A button to add a record, and edit and delete on each row.
- The name as a link to the record's page.

It starts sorted by name.

## Forms

Adding and editing happen in a dialog, with Save and Cancel. Escape also cancels. Pressing Save twice saves once. If a save fails, the dialog stays open with what was typed, and a message says why.

## Deleting

Deleting always asks first, in a dialog that names the record and says what will happen to the records linked to it. Cancel is chosen to begin with. There is no undo.

## Messages

- While loading: "Loading…"
- No connection: "Can't reach Accountable. Check your connection and try again."
- Something wrong in the app: "Something went wrong. Try again."
- A field the app refuses, with no message of its own: "Check the fields and try again."
- A record that is gone: "This organization no longer exists.", or contact, or deal, with a link to the list.
- A linked record deleted while saving: "Something this record links to has just been deleted. Reload and try again."
- An organization or contact chosen in a form that is gone: "That organization no longer exists. Choose another.", or contact.
- An address that isn't a page: "Page not found.", with a link home.

## Two people at once

Everyone works on the same records. A teammate's change shows after a refresh. If two people edit the same record at the same time, the last save wins, and the history shows both.
