# Search

A search box in the top bar of every page finds organizations, contacts and deals by part of their name, ignoring case. It is there while a page loads and when an address isn't a page, but not on the sign-in screen. It says "Search by name" while it is empty, and takes up to 200 characters.

## Results

- Results appear in a list under the box, 0.2 seconds after the last letter, grouped under "Organizations", "Contacts" and "Deals", up to 6 of each. A kind with none is left out. Names that start with the text come first, then the shortest names, so that a name typed in full is always there.
- A result also shows the organization's industry, or the contact's or deal's organization, which tells apart two with the same name. One that has none shows only its name.
- As soon as the text changes, the results of the text before it go away, and it says "Loading…" until the new ones are there.
- With no match it says "Nothing found."
- If the search fails, it says why, with a message from `docs/specs/tables.md`, such as "Can't reach Accountable. Check your connection and try again." Enter tries again.
- Each time the list opens it searches again, so it shows what has been added, renamed or deleted.
- Accents matter: "éco" finds "ÉCOLE", but "eco" doesn't.
- `%`, `_`, `/` and `\` are ordinary characters. Spaces before and after the text don't count, and only spaces find nothing and open nothing.
- Screen readers hear the number of results, such as "3 results".

## Choosing one

- Choosing a result opens its page, empties the box and closes the list. The keyboard goes to the top of the page, so that the next Tab reaches its first control. The same happens when it is the page already open.
- Enter in the box opens the first result. Until the results for the present text are there, Enter does nothing, so it never opens a result of an earlier text.
- The arrow keys and Tab move through the results. The up arrow on the first one goes back to the box.
- While an input method is composing, such as for Japanese or an accent, Enter, Escape and the arrow keys belong to it.
- If the result the keyboard is on goes away, the keyboard goes back to the box.

## Closing the list

- Escape closes only the list. The text stays, and the keyboard goes to the box. Escape again empties the box.
- A click elsewhere, Tab past the last result, or going to another window also closes it, and the text stays.
- Typing, a click in the box or the down arrow opens it again.
- An answer that comes after the list was closed doesn't open it.
- After signing out, the next person to sign in finds the box empty.

## Look

- The list lies over the page, also over the pipeline's headings and its message, which are back once it closes. Dialogs and the user menu close it when they open.
- Long names wrap. A list taller than the window scrolls inside itself.
- `docs/specs/look-and-feel.md` says how the top bar fits a narrower window.
