# Pipeline

The deals as cards on a board, one column per stage. See the pipeline mockup in `docs/changes/mvp/mockups/`.

## Board

- The top shows the number of open deals, their total value and their expected revenue. Won and lost deals are left out.
- Each column's heading has its stage, number of deals, total value and expected revenue.
- The stage headings stay at the top of the window when the page is scrolled down a long column.
- A card shows the deal's name, which links to its page, its organization, if it has one, its value, chance of closing and close date: "Closes Mar 28" for an open deal and "Closed Mar 6" for a won or lost one. A late one says "Late, was due Mar 3" in red. The year is left out if it is the current one.
- "Add deal" at the top of a column starts a deal at that stage. It appears at the top of the column.
- Long names wrap within their card, and very large amounts within their heading. All six columns fit a window 1280 pixels wide. In one narrower than about 1230 the columns stop shrinking and the page scrolls sideways.

## Moving a card

- Drag a card to another column to change the deal's stage. `docs/specs/deals.md` says what else changes.
- Drag it within a column to change its place. That isn't a change to the deal, so it isn't in the history.
- A card can be dropped anywhere in a column, and stays there, including after a refresh. If the card below that place has just been deleted, or moved to another column by a teammate, it goes to the end of the column.
- Two people can move cards at the same moment. Both moves are kept, one after the other, and the history shows the stage each deal really left.
- A card in hand is tilted, with a shadow, and in dark mode a lighter surface, and the others make room for it. The page scrolls when it is held near the edge of the window. The whole space below a column's heading takes a card, also below its last one. Dropped anywhere else, or where it was, it goes back.
- By keyboard: Space picks up the card in focus, the arrow keys move it, Space drops it and Escape puts it back. The keyboard stays on the card, also when a move is refused and the card goes back, unless the person has gone on to something else. It works from the link inside a card too, and after the drop the keyboard is on the card.
- Screen readers hear how to move a card when it is in focus, and then each step: "Picked up Fleet tracking, at place 1 in Proposal.", "Fleet tracking is at place 2 in Negotiation.", "Fleet tracking is outside the columns.", "Dropped Fleet tracking at place 2 in Negotiation." and "Fleet tracking is back at place 1 in Proposal."
- All the figures change as soon as the card lands.
- If a move can't be saved, that card goes back and a message at the bottom of the window names the deal and says why, such as "Meter reading pilot wasn't moved. Can't reach Accountable. Check your connection and try again." It stays in sight wherever the page is scrolled, until the next move. If several moves fail, it is about the latest. The name is the one the deal had when it was moved, and a long one is cut short. Someone who has gone to another page meanwhile sees it when they come back. It is gone after a refresh or signing out. Other moves stay. For a deal that a teammate has deleted, the reason is "This deal no longer exists.", and its card goes away.
- The message lies over the page and never moves the board to make room for itself. What is under it can still be clicked. At the end of the page it is below the last card. If it would cover the card in focus, the page scrolls just enough to show that card, but not during a drag.
- After the last move is saved or refused, the board loads again and shows what teammates have changed. During a drag that waits until the card is dropped.
- A move is refused if the computer's date is more than a day from the date in UTC, as it would give a won or lost deal the wrong close date. The reason is "Your computer's date looks wrong. Correct it, then try again."

With no deals, the columns are empty and each still offers "Add deal".

## Loading

It says "Loading…" until the board is there. If the deals can't be loaded, the message from `docs/specs/tables.md` is beside the page's title. If they can't be loaded again after a change, the board stays as it was, with that message at the bottom of the window. The board is downloaded when it is first opened. If that fails, it says "This page can't be loaded. Check your connection, then refresh."
