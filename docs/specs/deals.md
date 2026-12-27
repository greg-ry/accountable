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
- Moving a deal to Won or Lost sets its close date to today. In the form the date can then be changed to an earlier one. Moving it back to an open stage leaves the date as it is.
- Expected revenue is the value times the chance of closing.

## Late deals

An open deal is late from the day after its close date, by the person's own date. It stands out in the table, on its page and on its pipeline card, in words as well as color.

## Table

Name, organization, stage, value, chance, close date and who added it. It works as `docs/specs/tables.md` says. Stage sorts in the order of the stages. With no deals, it says "No deals yet. Add the first one."

## Page

Details (every field, with the organization and contact as links, who added it and who last changed it), its timeline and its history.

## Form

A new deal starts at New, 10%, closing 30 days from today. Choosing a stage fills in its usual chance. For Won and Lost the chance can't be changed, and the date starts as today and can't be in the future.

## Deleting

Its activities are deleted with it. Its organization and contact stay. The dialog gives the number, such as "Its 2 activities will be deleted."
