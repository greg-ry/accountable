# Accountable spec

What Accountable is and how it behaves. Read this first. While a change is being built, its branch describes the finished result, and `docs/STATUS.md` says what works so far. Each change to the product has its own folder in `docs/changes/` with the intent and plan for that change; once a change is done, this file is updated to match.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What it is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team, shared on the web. Think of it as a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional.

## Users and setting

- A small team, using one shared Accountable every day. Everyone signs in, and everyone can do everything.
- It is on the web, at its onrender.com address, hosted on Render. The data is in a database on Supabase.
- It also runs locally from one documented command that works on Mac, Linux and Windows. Either way it needs an internet connection, for Supabase.
- Every change is kept: it's still there after a browser refresh and every time the app starts.
- One documented command, `npm run seed`, resets the data to the sample data, after asking.
- Technology: see `docs/TECH_STACK.md`. Look: see `docs/BRAND.md`. What is built so far, and how to run it: see `docs/STATUS.md`.

## Areas

The detail of each area is in its own file in `docs/specs/`.

| Area                                             | What it covers                                          |
| ------------------------------------------------ | ------------------------------------------------------- |
| [Sign-in and the user menu](specs/sign-in.md)    | Signing in and out, and the menu under your initials    |
| [Dashboard](specs/dashboard.md)                  | The landing page: how sales are going                   |
| [Organizations](specs/organizations.md)          | The companies we do business with                       |
| [Contacts](specs/contacts.md)                    | The people we deal with, including leads and customers  |
| [Deals](specs/deals.md)                          | The potential sales and their stages                    |
| [Pipeline](specs/pipeline.md)                    | The deals as cards on a board                           |
| [Activities and follow-ups](specs/activities.md) | What happened or needs to happen with a contact or deal |
| [Tables, forms and messages](specs/tables.md)    | How every table, form, delete and error message behaves |
| [Who added it, and history](specs/history.md)    | Who did what to each record                             |
| [Search](specs/search.md)                        | The search box in the top bar                           |
| [Sample data](specs/sample-data.md)              | What the app starts with                                |
| [Look and feel](specs/look-and-feel.md)          | Brand, screen size, light, dark and system themes       |

## Not included

- Roles and permissions.
- A sign-up page, signing in with Google or a magic link, or a password reset.
- Undoing a change from the history.
- Live updates while a teammate is working. Their changes show when the person comes back to the window, or after a refresh.
- Moving data from a local database file to Supabase.
- A layout for phones.
- AI features.
- Email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard.
- Tags or custom fields.
- Changing the pipeline stages.
- Importing or exporting data.

## Checking it works

Passing tests is necessary but not enough. Before a change is called done, someone uses the app end to end in a real browser, the way a salesperson would: every section and action above, each screen checked by eye, with no errors in the browser's console.
