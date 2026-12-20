# Accountable spec

What Accountable is and how it behaves. Read this first. Each change to the product has its own folder in `docs/changes/` with the intent and plan for that change; once a change is done, this file is updated to match.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What it is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional.

## Users and setting

- One salesperson, using Accountable on their own computer every day.
- It runs locally from one documented command that works on Mac, Linux and Windows, and needs no internet connection.
- Every change is kept: it's still there after a browser refresh and every time the app starts.
- One documented command resets the data to the sample data.
- Technology: see `docs/TECH_STACK.md`. Look: see `docs/BRAND.md`. What is built so far, and how to run it: see `docs/STATUS.md`.

## Sections

### Dashboard

The landing page, showing how sales are going at a glance:

- Deals won and revenue won, month by month.
- The open pipeline and its expected revenue (each deal's value times its probability of close).
- A sales funnel showing how much value reaches each stage.
- Recent activity.
- Follow-ups that are coming up or overdue.

It includes at least a line chart, a bar chart and a visual of the pipeline. Its figures match the data, and they change when a deal is marked won or a follow-up is added.

### Organizations

The companies we do business with. Opening one shows its contacts and deals.

### Contacts

The people we deal with, including leads and customers. The table can be filtered by status. Opening a contact shows their organization and a timeline of everything that has happened with them.

### Deals

The potential sales, with each one's stage, value and close date. Opening a deal shows its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.

### Pipeline

The deals as cards on a board, one column per stage.

- Dragging a card to another column changes the deal's stage and its probability of close.
- Dragging a card within a column changes its place. A card can be dropped anywhere in a column and stays where it was dropped, including after a refresh.
- A new deal can be added straight into a column, and starts at that stage.
- The board shows the total value and expected revenue of the deals still open, and each column shows its own. The figures change as soon as a card moves.

## Tables

Every table has a search box, columns that sort when you click their headings, a way to add a new record, and edit and delete on each row. That's how a new deal, lead or customer is added. Deleting asks first, and says what will happen to the records linked to the one being deleted.

Each record's page shows the records it is linked to.

## Records

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, the organization they belong to, and a status (lead, qualified or customer). A lead is a contact with the lead status, so there is no separate list of leads.
- **Deal**: a potential sale. Name, the organization and the main contact it is with, its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, and its expected or actual close date. Each stage has a usual probability of close, and a deal takes its new stage's probability when it moves. A probability set by hand is kept until the stage changes.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

## Activities and follow-ups

From any contact or deal you can log an activity and give it a follow-up date. Activities can be edited and deleted.

- A logged activity appears in the timeline of its contact or deal, newest first.
- A follow-up shows on the dashboard as upcoming or overdue until it's marked done.
- When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears by itself in its timeline and in the dashboard's recent activity.

## Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue.

## Look and feel

The look follows `docs/BRAND.md`, which takes priority over any general design guidance. It is designed for a laptop or desktop screen. Every screen is sharp, modern and professional, and the dashboard is visually striking.

### Light and dark mode

The app has a light mode and a dark mode. Light mode is the default.

- A toggle in the app shell, on every page, switches between the two. Every section follows the mode, including charts, dialogs and messages.
- The choice is remembered in the browser, so it is still there after a refresh and when the app restarts. Opening the app in dark mode never flashes light first.
- The data reset command does not change the choice, as it is not part of the data.
- Dark mode uses the dark surfaces and ink in `docs/BRAND.md`. Its text meets WCAG AA: 4.5:1 for normal text, and 3:1 for large text and for UI elements such as chart lines and icons.
- The app does not follow the computer's own dark mode setting. The toggle is the only way to change the mode.

## Not included

- Sign-in, user accounts or several users, and a record of who did what.
- Following the computer's own dark mode setting, or a layout for phones.
- AI features.
- Email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard.
- Tags or custom fields.
- Changing the pipeline stages.
- Importing or exporting data.
- Use from anywhere other than the computer it runs on.

## Checking it works

Passing tests is necessary but not enough. Before a change is called done, someone uses the app end to end in a real browser, the way a salesperson would: every section and action above, each screen checked by eye, with no errors in the browser's console.
