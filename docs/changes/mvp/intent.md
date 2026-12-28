# Intent: the Accountable MVP

This change is built on the current app, which has sign-in, the user menu, the light, dark and system themes, and a Home page, but no organizations, contacts, deals or activities yet. It adds the CRM itself, plus the search and "who added it" that `docs/changes/multi-user/intent.md` left waiting for it.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for a small team, shared on the web. Everyone signs in and works on the same organizations, contacts and deals. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page, in place of today's Home page: how sales are going at a glance. Deals won and revenue won month by month, the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and the follow-ups that are coming up or overdue. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting asks first, and says what will happen to the records linked to the one being deleted.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. A follow-up shows on the dashboard as a task until it's marked done. Activities can be edited and deleted too. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself.

### Search

A search box in the top bar of every page finds any organization, contact or deal by part of its name, ignoring case. Choosing a result opens that record's page.

### Who added it

Each organization, contact, deal and activity records who added it and who last changed it, and shows who added it. The entry made when a deal changes stage shows who moved it. People show by their display name, or by their email if there is none, as in the user menu. Sample records show "Sample data".

### History

Each organization, contact and deal has a history on its page, newest first: who added it, and every change since, with who made it, when, and each field's old and new value. Adding, editing or deleting an activity shows in the history of the contact or deal it belongs to. Moving a card within its column is not a change to the deal, so it isn't recorded.

The history is separate from the timeline, which is about what happened with the customer. A change of stage shows in both. Nobody can edit the history, and it is for reading only: there is no undo. Deleting a record deletes its history too.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, the organization they belong to, and a status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, the organization and the main contact it is with, its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, and its expected or actual close date. Each stage has a usual probability of close, and a deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts. An empty database is filled with it once, and starting the app never replaces data that is already there. It has organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. Every section, chart, dialog and message works in the light and dark themes the app already has, and meets WCAG AA in both. It is designed for a laptop or desktop screen.

## Affected users and systems

- A small sales team, sharing one Accountable every day. Everyone can do everything.
- Supabase, for the data and sign-in, and Render, which hosts the app. Both are already set up in the code. No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- The data lives in Postgres on Supabase, through SQLAlchemy Core, and the tables are made by migrations that run when the app starts. Everything works the same on SQLite, which the tests use.
- Every new API route refuses anyone signed out. Who added or changed a record comes from the sign-in, never from the request.
- It is on the web on Render's free plan, and also runs locally with one documented command that works on Mac, Linux and Windows. Either way it needs an internet connection, for Supabase. The tests never touch Supabase and need no secrets.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command, `npm run seed`, resets the data to the sample data, to start again from scratch. The database may be the one the whole team shares, so it says which database it will replace and does nothing until the person types `yes`.
- If two people edit the same record at the same time, the last save wins, with no warning. The history shows both changes.
- Not in the MVP: roles and permissions; undoing a change from the history; live updates while someone else is working (a refresh shows their changes); a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, open it in a browser, sign in and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first. The reset command asks first, then brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close, and the deals list shows both. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage. Follow-ups show on the dashboard as upcoming or overdue until they're marked done.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline. All of it holds in light and dark mode.
8. The search box finds an organization, a contact and a deal by part of a name, in any case, and opens the one chosen.
9. When two people are signed in, each sees the records the other added after a refresh, with the right name on each. Sample records show "Sample data".
10. Editing a record adds an entry to its history with the right person, time, and old and new values, and so does moving a deal to another stage. Saving without changing anything adds none.
11. Signed out, every page shows the sign-in screen and every API route refuses.
12. `npm run check` passes and never touches Supabase.
13. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## After the MVP

- Live updates: a teammate's changes appear without a refresh.
