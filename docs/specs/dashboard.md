# Dashboard

The landing page: how sales are going at a glance. See the dashboard mockup in `docs/changes/mvp/mockups/`.

- **Open pipeline**: the total value of the open deals and how many there are. **Expected revenue**: each open deal's value times its chance of closing.
- **Value reaching each stage**: a sales funnel from New to Won, with the value at each stage and what share of New that is. Open and won deals count in every stage up to their own. A lost deal counts in every stage up to the one it was lost from.
- **Revenue won by month**: a line chart of the last 12 months, including this one.
- **Deals won by month**: a bar chart of the same months. A won deal belongs to the month of its close date.
- **Follow-ups**: everything not done, split into overdue and upcoming, earliest first. Today's are upcoming. Each links to its contact or deal and can be marked done.
- **Recent activity**: the 10 newest activities and changes of stage, by when they happened. Each links to its contact or deal.

Each chart's figures can also be read by a screen reader, as a table, and by pointing at the chart or using the arrow keys.

With nothing to show, a part says so: "No deals yet.", "No deals won in the last 12 months.", "No follow-ups to do." or "Nothing has happened yet."
