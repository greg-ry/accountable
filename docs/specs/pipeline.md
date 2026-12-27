# Pipeline

The deals as cards on a board, one column per stage. See the pipeline mockup in `docs/changes/mvp/mockups/`.

## Board

- The top shows the number of open deals, their total value and their expected revenue. Won and lost deals are left out.
- Each column's heading has its stage, number of deals, total value and expected revenue.
- A card shows the deal's name, which links to its page, its organization, value, chance of closing and close date. A late one says "Late, was due Mar 3".
- "Add deal" at the top of a column starts a deal at that stage. It appears at the top of the column.

## Moving a card

- Drag a card to another column to change the deal's stage. `docs/specs/deals.md` says what else changes.
- Drag it within a column to change its place. That isn't a change to the deal, so it isn't in the history.
- A card can be dropped anywhere in a column, and stays there, including after a refresh. If the card below that place has just been deleted, or moved to another column by a teammate, it goes to the end of the column.
- Two people can move cards at the same moment. Both moves are kept, one after the other, and the history shows the stage each deal really left.
- By keyboard: Space picks up the card in focus, the arrow keys move it, Space drops it and Escape puts it back. Screen readers hear each step.
- All the figures change as soon as the card lands.
- If a move can't be saved, that card goes back and a message says why. Other moves stay. For a deal that a teammate has deleted, it says "This deal no longer exists."
- A move is refused if the computer's date is more than a day from the date in UTC, as it would give a won or lost deal the wrong close date. It says "Your computer's date looks wrong. Correct it, then try again."

With no deals, the columns are empty and each still offers "Add deal".
