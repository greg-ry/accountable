# Dashboard

The landing page: how sales are going at a glance. See the dashboard mockup in `docs/changes/mvp/mockups/`.

- **Open pipeline**: the total value of the open deals and how many there are. **Expected revenue**: each open deal's value times its chance of closing, added up and then rounded once to a whole dollar, a half going up. The pipeline rounds the same way, so the two agree.
- **Value reaching each stage**: a sales funnel from New to Won, with the value at each stage and what share of New that is. Open and won deals count in every stage up to their own. A lost deal counts in every stage up to the one it was last lost from: up to Negotiation if it had been won, and only in New if it was added as lost.
- **Revenue won by month**: a line chart of the last 12 months, including this one.
- **Deals won by month**: a bar chart of the same months. A won deal belongs to the month of its close date.
- **Follow-ups**: everything not done, split into overdue and upcoming, earliest first. Today's are upcoming. Each links to its contact or deal and can be marked done.
- **Recent activity**: the 10 newest activities and changes of stage, by when they happened. An activity with a time still to come isn't shown until then. Each links to its contact or deal.

Each chart's figures can also be read by a screen reader, as a table, and by pointing at the chart or using the arrow keys.

If the computer's date is more than a day from the date in UTC, the months can't be right. In place of the figures it says "Your computer's date looks wrong. Correct it, then try again."

With nothing to show, a part says so: "No deals yet.", "No deals won in the last 12 months.", "No follow-ups to do." or "Nothing has happened yet."
