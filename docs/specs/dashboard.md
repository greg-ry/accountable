# Dashboard

The landing page, at the home address: how sales are going at a glance. See the dashboard mockup in `docs/changes/mvp/mockups/`.

- **Open pipeline**: the total value of the open deals and how many there are, such as "in 9 open deals". **Expected revenue**, "value times chance of closing": each open deal's value times its chance of closing, added up and then rounded once to a whole dollar, a half going up. The pipeline rounds the same way, so the two agree.
  The open pipeline is the largest figure on the page. The two fill the height of the funnel beside them.
- **Value reaching each stage**: a sales funnel from New to Won, with the value at each stage and what share of New that is. Open and won deals count in every stage up to their own. A lost deal counts in every stage up to the one it was last lost from: up to Negotiation if it had been won, and only in New if it was added as lost. Each stage has its value under it, and "All deals" or a share such as "81% of New". A share that is more than nothing but less than 1% says "under 1% of New". A stage with little or no value still shows, as a thin line. In a narrow window "of New" moves to a line of its own, so that the shares stay apart.
- **Revenue won by month**: a line chart of the last 12 months, including this one. This month is marked with a dot and its exact amount. The amounts beside the chart are round and short, such as "$50k", "$100k" and "$150k", or "$1.5M".
- **Deals won by month**: a bar chart of the same months. A won deal belongs to the month of its close date. Each bar has its number above it, and this month's bar and name stand out.
- **Follow-ups**: everything not done, split into overdue and upcoming, earliest first. Today's are upcoming. Each has the activity's description, links to its contact or deal and can be marked done. Beside it is its date: "Mar 13", "Today", or in red "Mar 6, 4 days late". The year shows only if it isn't the current one.
  - "Overdue" and "Upcoming" each show their first 5. With more, a button under them shows the rest, such as "Show all 60 overdue", and then "Show fewer overdue". One with nothing in it is left out, heading and all.
  - A long description is cut, with "Show more", as in a timeline.
  - Once marked done, a follow-up leaves the list. If the keyboard was on it, it goes to the box of the follow-up now in its place, to the one before if that was the last, or to the "Follow-ups" heading if none is left. If it can't be saved, the box goes back and a message under it says why, as `docs/specs/activities.md` describes.
- **Recent activity**: the 10 newest activities and changes of stage, by when they happened. An activity with a time still to come isn't shown until then. Each looks as it does in a timeline, with a link to its contact or deal, but without its follow-up, which stands in Follow-ups.

The figures of the line and bar charts can also be read by a screen reader, as a table with months such as "Mar 2026". Pointing at a chart, or choosing it with Tab and using the left and right arrow keys, shows a month's exact figure, such as "Mar 2026 $45,900" or "Mar 2026 2 deals", in a box above the chart's highest point, so that it covers none of the line or the bars. The charts draw themselves in when the page opens, unless the device asks for reduced motion.

A very large amount beside or under the funnel is shown smaller, and never breaks in two. In a narrow window the names of its stages are shown smaller too, and never break inside a word.

The figures are as of when the page opened, and load again after a change and when the person comes back to the window. While they first load it says "Loading…". If they can't load, a message takes their place, or shows above them if there were some already, as `docs/specs/tables.md` describes. If the page itself can't be downloaded it says "This page can't be loaded. Check your connection, then refresh."

If the computer's date is more than a day from the date in UTC, the months can't be right. In place of the figures it says "Your computer's date looks wrong. Correct it, then try again."

With nothing to show, a part says so: "No deals yet.", "No deals won in the last 12 months.", "No follow-ups to do." or "Nothing has happened yet."
