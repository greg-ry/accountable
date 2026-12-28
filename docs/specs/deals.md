# Deals

The potential sales.

## Record

- Name.
- Organization and main contact. Both are optional.
- Stage: New, Qualified, Proposal, Negotiation, Won or Lost. The first four are open.
- Value, in whole US dollars, from $0 to $1,000,000,000.
- Chance of closing: the probability of close, from 0% to 100%.
- Close date: when it is expected to close, or when it did.

## Stage and chance of closing

- Each stage has a usual chance: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- A deal takes its new stage's usual chance when it moves. A chance set by hand is kept until the stage changes.
- A won deal is always 100% and a lost deal always 0%.
- Moving a deal to Won or Lost sets its close date to today, by the person's own date. In the form the date can then be changed to an earlier one. Moving it back to an open stage leaves the date as it is.
- Expected revenue is the value times the chance of closing.

## Late deals

An open deal is late from the day after its close date, by the person's own date. It stands out in the table, on its page and on its pipeline card, in words as well as color, such as "Mar 3, 2026, late" in red.

## Table

Name, organization, stage, value, chance, close date and who added it. It works as `docs/specs/tables.md` says. Stage sorts in the order of the stages, and shows its color beside its name. With no deals, it says "No deals yet. Add the first one."

## Page

Details (every field, with the organization and contact as links, who added it and who last changed it), its timeline and its history.

## Form

The dialog is titled "Add deal", or "Edit Fleet tracking" with the record's name. Its fields are Name, Organization, Contact, Stage, "Value in US dollars", "Chance of closing, %" and Close date.

A new deal starts at New, $0, 10%, closing 30 days from today, by the person's own date. Choosing a stage fills in its usual chance. For Won and Lost the chance is grayed out and can't be changed, and the date starts as today and can't be in the future. A deal that was already won or lost keeps its date, even one that is tomorrow here because a teammate further east closed it. Going back to a stage chosen earlier in the form brings back the chance it had, and for Won or Lost its date. The open stages share one date, which comes back after Won or Lost. For a new deal that was started in the pipeline's Won or Lost column, that is 30 days from today.

Organization and contact are lists by name, with None. Every contact is offered, whatever the organization, and choosing one doesn't change the other. While a list loads, the form says "Loading organizations…" or "Loading contacts…" in its place, and if it can't be loaded, "Organizations can't be loaded, so this deal's organization stays as it is.", or the same for contacts. Saving then keeps what the deal had.

The value is typed as `45000`, `45,000`, `$45,000`, `45 000` or `1,250,000`, and an editing form shows it as `45,000`. Anything else, such as `45.000`, `45.50`, `4,5000` or a value below 0, isn't saved, as the app never guesses. A message beside the field says "Enter whole dollars, such as 45,000." Above the limit it says "Enter $1,000,000,000 at most." This is the same in every browser and region. A value of 0, as in a new deal, is selected when the field gets the keyboard, so typing replaces it.

A chance that isn't a whole number from 0 to 100 isn't saved either: "Enter a whole number from 0 to 100."

A close date that is empty, or outside the years 2000 to 2099, isn't saved. The browser says why, in its own words, beside the field.

## Deleting

Its activities are deleted with it. Its organization and contact stay. The dialog gives the number, such as "Its 2 activities will be deleted." With none, it says "Nothing else is linked to it."
