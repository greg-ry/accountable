# Tables, forms and messages

## Tables

Organizations, Contacts and Deals each have a table with:

- A search box that filters it as you type, by anything shown in a row, ignoring case. With no match, it says "Nothing matches your search."
- Headings that sort when clicked, up and then down. An arrow shows which way. Empty values come last.
- A button to add a record, and edit and delete on each row.
- The name as a link to the record's page.

Names, addresses and other text are on one line when the window has room. When space is short, or for very long text, they wrap within their column, and only text with a word of more than 20 letters can break inside a word. In the contacts table the organization and the job title wrap before the name and the email do. An email or web address wraps after the @ or before a dot, here and on a record's page. Even very long text never makes the page scroll sideways at 1280 pixels.

The search, the filter and the sort are kept in the address, such as `/contacts?search=acme&status=lead&sort=-email`, where the minus sign means down. So they are still there after Back, after a refresh and for a teammate who gets the link. Changing them adds no steps for Back: one step leaves the table. A status or column in the address that doesn't exist is ignored. The link in the top bar opens the table without them.

It starts sorted by name. With no records at all, a message takes the place of the table. Numbers and money are on the right of their column. An empty value is a blank cell.

## Forms

Adding and editing happen in a dialog, with Save and Cancel. Escape also cancels. Pressing Save twice saves once. While it saves, Save, Cancel and Escape do nothing. If a save fails, the dialog stays open with what was typed, and a message says why. Text boxes stop at 200 characters, or 10,000 for notes and descriptions. A name that is empty, or only spaces, says "Enter a name." An activity's description says "Enter a description."

## Deleting

Deleting always asks first, in a dialog that names the record and says what will happen to the records linked to it. The dialog's title is "Delete Acme?", with the record's name. Cancel is chosen to begin with, and Delete works once the dialog has loaded what will happen. If that fails to load, or the delete fails, a message says why and the dialog stays open. There is no undo. The button that confirms is filled with the error color, so it doesn't look like Save.

When a dialog closes, the keyboard goes back to the button that opened it. After a delete that button is gone, so the keyboard goes to the first control on the page. On a page with a table, that is its search box. The same happens if the button is gone after a save, such as when an edited row no longer matches the search. Deleting from a record's own page goes to the list. After deleting an activity, the keyboard goes to the timeline's "Log activity" button.

## Reloading

What is on screen loads again when its page opens, after the person's own change, and when they come back to the window: from another tab or program, or with a click into it when it was in view all along. What a teammate changed meanwhile then shows, also on the dashboard, the pipeline and in the search results. Nothing says that it is loading, and the scroll position, the keyboard's place and texts opened with "Show more" stay. A card being dragged stays in hand, and the rest of the board changes once it is dropped. If the reload fails, the page stays as it was, with the message above it.

Edit, chosen while a reload is running, first says "Loading…" in the dialog, with Cancel, so that the form starts with the record as it is now. If that reload fails, the form opens with what the page has. A form that is already open keeps what it has, with what was typed and chosen; only a box that was empty can fill with what a teammate entered.

## Messages

A page that can't load tries once more by itself before it says so. If a table, a record's page, or a list of linked records or a timeline on it can't be loaded again, it stays as it was, with the message above it.

- While loading: "Loading…"
- No connection: "Can't reach Accountable. Check your connection and try again."
- Something wrong in the app: "Something went wrong. Try again."
- A field the app refuses, with no message of its own: "Check the fields and try again."
- A record that is gone: "This organization no longer exists.", or contact, or deal, with a link to the list, such as "Go to organizations". If its page was already open, the page stays as it was, with that message above it, and a form open on it stays open with what was typed.
- Two people changing the same records at the same moment, so that only one could be saved: "Someone else was changing the same records. Try again."
- An organization or contact chosen in a form that is gone: the list shows "Deleted organization" as the choice, and Save says "That organization no longer exists. Choose another." beside it, until another or None is chosen. The same for a contact, and when it goes while the form is open. If it is deleted while saving, the message is above the buttons. The form never changes the choice by itself.
- Any other link to a record that was deleted while saving: "Something this record links to has just been deleted. Reload and try again."
- A computer whose date is more than a day from the date in UTC, when moving a card on the pipeline or opening the dashboard: "Your computer's date looks wrong. Correct it, then try again."
- An address that isn't a page: "Page not found.", with the link "Go to the home page".

## Two people at once

Everyone works on the same records. A teammate's change shows at the next reload, as above, not while the person is looking at the page. If two people edit the same record at the same time, the last save wins, and the history shows both. A form saves every field, so one left open for hours and then saved also puts back what a teammate has changed since it was opened.
