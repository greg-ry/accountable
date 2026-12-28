# Accountable MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the sales CRM: organizations, contacts, deals, activities, a pipeline board, a dashboard, search and history, shared by a signed-in team.

**Architecture:** FastAPI routes under `/api` read and write Postgres through SQLAlchemy Core. Every write goes through one small module that also records who did it and the history. The React app loads each list once with TanStack Query, sorts and searches it in the browser, and reloads after each change and when the person comes back to the window.

**Tech Stack:** FastAPI, SQLAlchemy Core, Alembic, Postgres (SQLite in tests); React 19, Vite, React Router, TanStack Query and Table, Recharts, @hello-pangea/dnd; pytest, Vitest, Playwright.

**Spec:** `docs/changes/mvp/intent.md` is the authority. The Design stage updates `docs/specs/` and adds mockups to `docs/changes/mvp/mockups/` before the build. Take colors and sizes from `mockup.css` there, but not its code. This plan says what each component does. The specs and mockups say how it looks and give its exact words. If they differ from this plan on looks or words, they win.

## Global Constraints

Every task includes this section.

- In `docs/changes/mvp/plan.md`, read "Data model", "API" and "Postgres and SQLite" in full, and any other task yours mentions. Read `AGENTS.md`, `docs/STANDARDS.md`, `docs/BRAND.md` for UI work, and the files in `docs/specs/` for your area.
- Never run anything against the live database. Never run `npm run dev`, `npm start` or `npm run seed`, as they use `.env`. Never read `.env`. To see the app, use `npm run dev:fake`, and to reset its data, `npm run seed:fake` (from Task 3).
- No raw SQL in `backend/`. Use SQLAlchemy Core, for check constraints and the Postgres lock too. There are two exceptions: `PRAGMA foreign_keys=ON` on SQLite, and `ALTER TABLE … ENABLE ROW LEVEL SECURITY` through `sa.DDL` in a migration, as neither SQLAlchemy nor Alembic has a function for it.
- Everything works the same on SQLite and Postgres. Follow "Postgres and SQLite" below.
- Every API route goes on the `api` router in `backend/main.py`, which refuses anyone signed out. Who did something comes from `current_user`, never from the request.
- Commit the transaction before the route returns: use `with writing(user) as write:` inside the route, not a FastAPI dependency.
- No query per row. A list route runs at most three queries, whatever its length.
- Every test runs in under a second, and passes on any date and in any time zone. Pass `today` or `now` in. Don't read the clock in a function that calculates.
- `npm run check` must pass at the end of every task: at least 80% coverage, complexity at most 15. Don't weaken a check.
- Colors live only in `frontend/src/theme/tokens.css`, in light and dark. Text meets WCAG AA (4.5:1, or 3:1 for large text, icons and chart marks). Add each new color pair to `tokens.test.ts`.
- Use the exact words in `docs/specs/`. On screen, probability is called "Chance of closing". Numbers and money use JetBrains Mono, except amounts within a sentence of the History. Money always shows its currency, such as `$12,500`. Plain business English, no exclamation marks.
- Don't use a native `alert` or `confirm`. Every control works by keyboard.
- Add only the dependencies listed under "New dependencies". Look up current docs with Context7 before using React Router 8, TanStack Table 9, TanStack Query 5, Recharts 3 or @hello-pangea/dnd 18. Table 9 differs a lot from version 8.
- Write the tests first and watch them fail. Name a test for exactly what it checks.
- Don't link to a section that isn't built yet.
- If you build something a person can see that its file in `docs/specs/` doesn't describe, add it there in the same commit. The last task of a slice also updates `docs/STATUS.md` and corrects its older lines.
- End commit messages with the attribution line you were given.

## Review Focus

These are the likeliest ways to hurt a person that the intent doesn't mention. Each has a test in the task named.

1. Someone opens, saves or deletes a record that a teammate has just deleted. They see a clear message, never a blank page or a server error (Tasks 2, 4 and 6).
2. A person west of London sees a close date or follow-up a day early, or something becomes late a day early (Task 4).
3. Someone double-clicks Save. One record is added, not two (Task 4).
4. A website is saved as `javascript:...`. It is refused, so nobody can click it (Task 2).
5. Someone moves a second card before the first has saved, or a move fails. Both moves stay, and a failed card goes back with a message (Task 16).

---

## New dependencies

Versions were checked with `npm view` on 2026-12-27. All were installed together with React 19.3.1 in a scratch folder. npm reported no conflicts or known vulnerabilities, and the table, drag and drop, charts and router rendered together under Strict Mode with no console errors.

| Package                               | Version   | Why                                                                                                                                                                          |
| ------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `react-router`                        | ^8.5.5    | Pages with addresses, and Back and refresh that work. Needs React 19.2.7 or later and Node 22.22 or later; both hold. Import from `react-router`; `react-router-dom` is gone |
| `@tanstack/react-query`               | ^5.108.11 | Loading and error states, one shared copy of each list, reload after a change, and putting a card back when a move fails                                                     |
| `@tanstack/react-table`               | ^9.3.8    | Sorting and searching tables. `docs/TECH_STACK.md` asks for a library                                                                                                        |
| `recharts`                            | ^3.11.3   | Line and bar charts, with keyboard support by default                                                                                                                        |
| `@hello-pangea/dnd`                   | ^18.0.1   | Drag and drop between lists. Arrow keys and screen reader messages work without extra code. Accepts React 19. Its last release was February 2025                             |
| `@fontsource-variable/jetbrains-mono` | ^5.3.1    | The brand's font for numbers, served by the app. Version 6 came out the day this was written, so use 5, like the font already installed                                      |
| `@axe-core/playwright` (dev)          | ^4.14.1   | Checks contrast and accessibility on every page in both themes                                                                                                               |

No new Python packages. Dialogs use the native `<dialog>`, forms use native inputs and `FormData` as `SignIn.tsx` does, and dates use native date inputs. A form, date or component library isn't needed.

## Postgres and SQLite

**What is on this machine:** Docker is running and has the `postgres:17` image. There is no `postgres` or `psql` program. A Postgres container belonging to another project (`partnerapplication-postgres-1`) is running: never use, stop or change it.

**What was checked** on a throwaway `postgres:17` container, now removed: the search rule, the startup marker, the migration lock, and the errors in this table.

| Difference                                                               | Guard                                                                                                                                                               |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQLite ignores foreign keys by default                                   | `PRAGMA foreign_keys=ON` on every SQLite connection, with a test                                                                                                    |
| Case: SQLite's `lower()` handles only A to Z                             | On SQLite, replace `lower` with Python's `str.lower` through `create_function`. Search with `column.icontains(term, autoescape=True)`, which is `ILIKE` on Postgres |
| `%` and `_` in a search                                                  | `autoescape=True`, with a test for each                                                                                                                             |
| Whole numbers over 2,147,483,647 are an error in Postgres, not in SQLite | Ids in paths, queries and bodies are limited to 1 to 2147483647. Deal value is at most 1,000,000,000. Totals are added up in Python or the browser, never in SQL    |
| Postgres refuses the character `\0` in text                              | The shared text type refuses it with a 422                                                                                                                          |
| Times: SQLite forgets the time zone                                      | The `UtcDateTime` column type refuses a time with no zone, stores UTC and always returns UTC                                                                        |
| Dates and booleans                                                       | `sa.Date` and `sa.Boolean`, only ever compared with Python dates and booleans                                                                                       |
| Order of nulls and of text                                               | Never `ORDER BY` a column that can be null. Name order is decided in the browser                                                                                    |
| Ids after a delete: SQLite can use an id again                           | `sqlite_autoincrement=True` on every table with a number id. Never insert an id yourself, as that breaks Postgres's counter                                         |
| Fixed choices                                                            | Text with a check constraint, not a Postgres enum                                                                                                                   |

`npm run test:postgres` (Task 1) runs the whole backend suite on a throwaway Postgres in Docker. The coordinator runs it before each slice's PR, and CI runs it on every push. `npm run check` doesn't need it.

## Data model

All in `backend/tables.py`, and created by migration `0002`. Text lengths are checked by the API, not the database.

**`people`**: everyone who has changed something.

| Column | Type | Rules                                                                                        |
| ------ | ---- | -------------------------------------------------------------------------------------------- |
| `id`   | Text | Primary key. The Supabase user id, or `sample-data`                                          |
| `name` | Text | Not null. Display name, else email, else `Unknown`. Updated on each change that person makes |

**Columns shared by `organizations`, `contacts`, `deals` and `activities`:** `id` Integer primary key; `added_by` and `changed_by` Text, not null, to `people.id`; `added_at` and `changed_at` UtcDateTime, not null. On adding, both pairs are the same.

**`organizations`**: `name` Text not null; `website`, `industry`, `notes` Text, can be null.

**`contacts`**

| Column                        | Type    | Rules                                                             |
| ----------------------------- | ------- | ----------------------------------------------------------------- |
| `name`                        | Text    | Not null                                                          |
| `email`, `phone`, `job_title` | Text    | Can be null                                                       |
| `organization_id`             | Integer | Can be null. To `organizations.id`, `ON DELETE SET NULL`. Indexed |
| `status`                      | Text    | Not null. Check: `lead`, `qualified`, `customer`                  |

**`deals`**

| Column            | Type    | Rules                                                                                       |
| ----------------- | ------- | ------------------------------------------------------------------------------------------- |
| `name`            | Text    | Not null                                                                                    |
| `organization_id` | Integer | Can be null. To `organizations.id`, `ON DELETE SET NULL`. Indexed                           |
| `contact_id`      | Integer | Can be null. To `contacts.id`, `ON DELETE SET NULL`. Indexed                                |
| `stage`           | Text    | Not null. Check: `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost`               |
| `value`           | Integer | Not null. Whole US dollars. Check: 0 to 1000000000                                          |
| `probability`     | Integer | Not null. Check: 0 to 100                                                                   |
| `close_date`      | Date    | Not null                                                                                    |
| `position`        | Integer | Not null. Place in its column, smallest first; ties go by `id`. Gaps and negatives are fine |

**`activities`**

| Column                  | Type        | Rules                                                                                    |
| ----------------------- | ----------- | ---------------------------------------------------------------------------------------- |
| `type`                  | Text        | Not null. Check: `note`, `call`, `email`                                                 |
| `contact_id`, `deal_id` | Integer     | To `contacts.id` and `deals.id`, `ON DELETE CASCADE`. Indexed. Check: exactly one is set |
| `description`           | Text        | Not null                                                                                 |
| `happened_at`           | UtcDateTime | Not null. Cut to the minute                                                              |
| `follow_up_on`          | Date        | Can be null. Indexed                                                                     |
| `done`                  | Boolean     | Not null. Always false when there is no follow-up date                                   |

**`history`**: one row per change. The API only reads it.

| Column                                     | Type        | Rules                                                                                                                           |
| ------------------------------------------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                       | Integer     | Primary key                                                                                                                     |
| `organization_id`, `contact_id`, `deal_id` | Integer     | `ON DELETE CASCADE`. Indexed. Check: exactly one is set                                                                         |
| `at`                                       | UtcDateTime | Not null                                                                                                                        |
| `person_id`                                | Text        | Not null, to `people.id`                                                                                                        |
| `action`                                   | Text        | Not null. Check: `added`, `changed`, `activity_added`, `activity_changed`, `activity_deleted`                                   |
| `changes`                                  | JSON        | Not null. List of `{"field", "old", "new"}`                                                                                     |
| `note`                                     | Text        | Can be null. For activity actions, such as `Call: Agreed the price`, at most 100 characters, cut by `shortened` in `history.py` |
| `from_stage`, `to_stage`                   | Text        | Both set when a deal's stage changed, otherwise both null (check)                                                               |

The timeline's stage entries are the `history` rows with a `to_stage`. They aren't stored twice.

**`app_state`**: `key` Text primary key. The row `sample-data` means this database has already had its sample data.

**What deleting does**

| Delete       | Removed with it                           | Kept, with the link emptied                                                                             |
| ------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Organization | Its history                               | Its contacts and deals. Each gets a history entry (`organization`: name to none) and a new `changed_by` |
| Contact      | Its own activities and history            | Its deals, with a history entry (`contact`: name to none) and a new `changed_by`                        |
| Deal         | Its activities, stage entries and history | Its organization and contact, unchanged                                                                 |
| Activity     | Nothing                                   | Its contact or deal, with an `activity_deleted` entry                                                   |

The code empties links itself, so that it can record history. `SET NULL` is the safety net.

## API

All JSON, all under `/api`. `401` signed out, `404` no such record, `422` bad input, or a chosen organization or contact that is gone or is deleted during the save: `That organization no longer exists. Choose another.` (or contact). For an activity whose contact or deal is gone, `This contact no longer exists.` (or deal). `409` for any other link broken during the save, and for a deadlock. Times are ISO with an offset, dates are `YYYY-MM-DD`. Below, `Ref` is `{id, name}` and `?` means it can be null.

Rules for all text: trim it; an empty optional value becomes null; a required one that is empty is refused. At most 200 characters, or 10,000 for `notes` and `description`.

```ts
type Audit = {
  added_by: string;
  added_at: string;
  changed_by: string;
  changed_at: string;
}; // names
type Organization = { id; name; website?; industry?; notes? } & Audit;
type OrganizationInput = { name; website?; industry?; notes? };
type Contact = {
  id;
  name;
  email?;
  phone?;
  job_title?;
  organization?: Ref;
  status;
} & Audit;
type ContactInput = {
  name;
  email?;
  phone?;
  job_title?;
  organization_id?;
  status;
};
type Deal = {
  id;
  name;
  organization?: Ref;
  contact?: Ref;
  stage;
  value;
  probability;
  close_date;
  position;
} & Audit;
type DealInput = {
  name;
  organization_id?;
  contact_id?;
  stage;
  value;
  probability?;
  close_date;
};
type Activity = {
  id;
  type;
  contact?: Ref;
  deal?: Ref;
  description;
  happened_at;
  follow_up_on?;
  done;
} & Audit;
type ActivityInput = {
  type;
  contact_id?;
  deal_id?;
  description;
  happened_at;
  follow_up_on?; // left out: none when added, unchanged in a PUT
  done?: boolean; // left out: false when added, unchanged in a PUT
};
type ActivityChange = Omit<ActivityInput, "contact_id" | "deal_id">;
type HistoryEntry = {
  id;
  at;
  person: string;
  action;
  note?;
  changes: { field; old?; new? }[];
};
type TimelineItem =
  | { kind: "activity"; at: string; activity: Activity }
  | {
      kind: "stage";
      id: number;
      at: string;
      person: string;
      deal: Ref;
      from_stage: Stage;
      to_stage: Stage;
    };
type Dashboard = {
  months: { month: string; deals_won: number; revenue_won: number }[]; // 12, "2026-01", oldest first
  open: { deals: number; value: number; expected: number };
  stages: { stage: Stage; deals: number; value: number; expected: number }[]; // the four open stages
  funnel: { stage: Stage; deals: number; value: number }[]; // New to Won
  recent: TimelineItem[]; // newest 10
  follow_ups: Activity[]; // all not done, earliest first
};
type SearchResult = {
  kind: "organization" | "contact" | "deal";
  id: number;
  name: string;
  detail?: string;
};
```

| Route                                                  | Body                         | Answer                              |
| ------------------------------------------------------ | ---------------------------- | ----------------------------------- |
| `GET`, `POST /organizations`                           | `OrganizationInput`          | List; `201` and the record          |
| `GET`, `PUT`, `DELETE /organizations/{id}`             | `OrganizationInput`          | Record; record; `204`               |
| `GET /organizations/{id}/links`                        |                              | `{contacts: number, deals: number}` |
| The same three for `/contacts`                         | `ContactInput`               | Links: `{deals, activities}`        |
| The same three for `/deals`                            | `DealInput`                  | Links: `{activities}`               |
| `GET /{organizations, contacts or deals}/{id}/history` |                              | `HistoryEntry[]`, newest first      |
| `GET /{contacts or deals}/{id}/timeline`               |                              | `TimelineItem[]`, newest first      |
| `POST /activities`                                     | `ActivityInput`              | `201` and `Activity`                |
| `PUT`, `DELETE /activities/{id}`                       | `ActivityChange`             | `Activity`; `204`                   |
| `PUT /activities/{id}/done`                            | `{done}`                     | `Activity`                          |
| `POST /deals/{id}/move`                                | `{stage, before_id?, today}` | `Deal`                              |
| `GET /dashboard?today=`                                |                              | `Dashboard`                         |
| `GET /search?q=`                                       |                              | `SearchResult[]`                    |
| `GET /health`                                          |                              | As now                              |

**Rules for deals**

- Usual probability: New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0.
- `probability: null` means the stage's usual one. A won deal is always 100 and a lost deal always 0, whatever is sent.
- A move to another stage sets the usual probability. A move to Won or Lost also sets `close_date` to `today`. A move back to an open stage leaves the date alone.
- `today`, in a move and for the dashboard, is refused with a `422` when it is more than a day from the date in UTC, as it then isn't today anywhere.
- A new deal, or one whose stage changes in the form, goes to the top of its column (`min(position) - 1`).
- Expected revenue is `value * probability / 100`. Add up `value * probability` first, then divide by 100 and round half up, once.

## Files that change

| Part              | Files                                                                                                                                | What for                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| Backend base      | `backend/tables.py`, `database.py`, `migrations/env.py`, `migrations/versions/0002_crm.py`                                           | Tables, connection, migration                          |
|                   | `backend/inputs.py`                                                                                                                  | Shared input types: text, ids                          |
|                   | `backend/records.py`, `history.py`                                                                                                   | Writing with who and history, for every kind of record |
|                   | `backend/auth.py`, `main.py`                                                                                                         | The person's name; routers, startup, serving pages     |
| Backend sections  | `backend/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `timeline.py`, `dashboard.py`, `search.py`                   | One router each                                        |
| Sample data       | `backend/sample_data.py`, `seed.py`                                                                                                  | The data and filling; the command                      |
| Frontend base     | `frontend/src/api/` (`client.ts`, `types.ts`, `queries.ts`)                                                                          | Calls, types, loading and saving                       |
|                   | `frontend/src/ui/` (`DataTable`, `Dialog`, `RecordDialog`, `DeleteDialog`, `PageState`, `History`, `AddedBy`, `format.ts`, `ui.css`) | Shared pieces                                          |
|                   | `frontend/src/App.tsx`, `sections.ts`, `testing/`                                                                                    | Routes, navigation, test helpers                       |
| Frontend sections | `frontend/src/organizations/`, `contacts/`, `deals/`, `activities/`, `pipeline/`, `dashboard/`, `search/`                            | Pages, forms and their CSS                             |
| Tests             | `tests/backend/test_*.py`, `frontend/src/**/*.test.ts(x)`, `e2e/*.spec.ts`, `e2e/postgres-tests.ts`                                  | See Proof                                              |
| Setup and docs    | `package.json`, `frontend/package.json`, `playwright.config.ts`, `.github/workflows/ci.yml`, `docs/`                                 | Commands, CI, docs                                     |

---

# Order of work

Five slices. Each has a branch from `mvp` and a PR back into it. Each ends with `npm run check` and `npm run test:postgres` passing, a review, ui-check for the new screens, and `docs/IMPROVE.md`.

## Slice 1: `mvp-foundation`

### Task 1: Tables, migration and the Postgres test run

**Files:**

- Create: `backend/tables.py`, `backend/migrations/versions/0002_crm.py`, `e2e/postgres-tests.ts`
- Modify: `backend/database.py`, `backend/migrations/env.py`, `tests/backend/conftest.py`, `tests/backend/test_database.py`, `package.json`, `.github/workflows/ci.yml`, `docs/TECH_STACK.md`
- Test: `tests/backend/test_tables.py`

**Interfaces:**

- Produces, in `backend/tables.py`: `metadata`, and the tables `people`, `organizations`, `contacts`, `deals`, `activities`, `history`, `app_state`; `UtcDateTime`; `STAGES: tuple[str, ...]` in board order, `STATUSES`, `ACTIVITY_TYPES`.
- Produces, in `backend/database.py`: `engine() -> sa.Engine`, one per database URL (cached), with `pool_pre_ping=True`, `pool_size=5`, `max_overflow=5` on Postgres; `upgrade_database(url: str) -> None` as now.
- Produces, in `conftest.py`: the fixture `database_url: str`, an empty database for each test; the fixture `database: sa.Engine`, with all tables made by the migrations, as in production, so that a mistake in the migration fails the tests. If migrating for each test is slow on SQLite, migrate one file per session and copy it.

Read "Postgres and SQLite" and "Data model" first.

- [ ] **Step 1: Write the failing tests**
  - `test_migrated_and_declared_tables_match`: after `upgrade_database(database_url)`, Alembic's `compare_metadata` against `metadata` gives `[]`, and the names of each table's check constraints equal those in `metadata`. Name every constraint.
  - `test_foreign_keys_are_enforced`: a contact with `organization_id=999` raises `IntegrityError`.
  - `test_lower_works_beyond_a_to_z`: selecting `func.lower("ÉCOLE")` gives `"école"`.
  - `test_times_come_back_in_utc`: store `2026-03-01T01:30+02:00`, read `datetime(2026, 2, 28, 23, 30, tzinfo=UTC)`. `test_a_time_without_a_zone_is_refused`: raises `StatementError`.
  - `test_bad_values_are_refused`, one case each: status `vip`, stage `closed`, value `-1`, probability `101`, an activity with no parent, an activity with both parents.
  - `test_ids_are_not_used_again`: add, delete, add gives a larger id.
  - Change the two existing `test_database.py` tests to expect every table, and to use `database_url`.
- [ ] **Step 2: Run them.** `uv run pytest tests/backend/test_tables.py -v --no-cov`. Expected: FAIL, no module `backend.tables`.
- [ ] **Step 3: Implement the tables, the migration and `engine()`.** Write the migration out in full. It must not import `backend.tables`, which will change later; copy `UtcDateTime`'s underlying type, `sa.DateTime(timezone=True)`.
- [ ] **Step 4: Lock migrations on Postgres.** In `env.py`, inside `context.begin_transaction()` and before `context.run_migrations()`, run `select(func.pg_advisory_xact_lock(<a fixed number>))` when the dialect is `postgresql`. Running it before `begin_transaction()` would stop Alembic from committing. Add `test_two_processes_can_migrate_at_once`: two threads call `upgrade_database` on one new database, and both succeed. Skip it on SQLite, giving the reason.
- [ ] **Step 5: Add `npm run test:postgres`**, which runs `node e2e/postgres-tests.ts`. It starts `postgres:17` with `docker run --rm -d -p 127.0.0.1::5432` and a unique name, waits until it answers, and runs `uv run pytest --no-cov` with `TEST_POSTGRES_URL` set. It always stops that container, by the name it made, and exits with pytest's code. Without Docker it says so and exits 1. In `conftest.py`, when `TEST_POSTGRES_URL` is set, `database_url` is that database with every table dropped first (reflect, then `drop_all`). Raise an error unless its host is `127.0.0.1` or `localhost`.
- [ ] **Step 6: Add it to CI** as a step after `npm run check`. In `docs/TECH_STACK.md`, say that the backend tests can also run on a throwaway local Postgres, and that CI does so.
- [ ] **Step 7: Run** `npm run check` and `npm run test:postgres`. Expected: both pass. **Commit** `Build: CRM tables and a Postgres test run`.

### Task 2: Who did it, history and the Organizations API

**Files:**

- Create: `backend/inputs.py`, `backend/records.py`, `backend/history.py`, `backend/organizations.py`
- Modify: `backend/auth.py`, `backend/main.py`, `tests/backend/conftest.py`, `tests/backend/test_auth.py`
- Test: `tests/backend/test_organizations.py`, `tests/backend/test_history.py`

**Interfaces:**

- Consumes: the tables, `engine()` and the `database` fixture from Task 1.
- Produces:

```python
# auth.py
@dataclass(frozen=True)
class User: id: str; email: str; name: str  # display name, else email, else "Unknown"
# inputs.py
RecordId   # int, 1 to 2147483647
Name       # required text, up to 200
ShortText  # optional text, up to 200
LongText   # optional text, up to 10000
# records.py
@dataclass(frozen=True)
class Write: connection: sa.Connection; person_id: str; at: datetime
def writing(user: User) -> ContextManager[Write]  # one transaction; adds or renames the person
@dataclass(frozen=True)
class Section:
    kind: str                 # "organization", "contact" or "deal"
    table: sa.Table
    select: Callable[[], sa.Select]                     # every column the answer needs, joined
    to_record: Callable[[sa.RowMapping], dict[str, Any]]  # the API's shape
    fields: tuple[str, ...]   # the fields history follows, named as in the API's record
def list_records(connection, section: Section) -> list[dict[str, Any]]  # in id order
def get_record(connection, section: Section, record_id: int) -> dict[str, Any]  # raises the 404
def lock_record(write: Write, table: sa.Table, record_id: int) -> None  # raises the 404
def add_record(write: Write, section: Section, values: dict[str, Any]) -> dict[str, Any]
def save_record(write: Write, section: Section, record_id: int, values: dict[str, Any]) -> dict[str, Any]
def unlink(write: Write, section: Section, field: str, linked_id: int) -> None  # field: "organization" or "contact"
def delete_record(write: Write, section: Section, record_id: int) -> None  # raises the 404
# history.py
def changes_between(old: dict, new: dict, fields: tuple[str, ...]) -> list[dict[str, Any]]
def record_history(write, kind: str, record_id: int, action: str, *, changes=(), note=None, from_stage=None, to_stage=None) -> None
def history_of(connection, kind: str, record_id: int) -> list[dict[str, Any]]
# organizations.py
router: APIRouter; ORGANIZATIONS: Section
```

- `conftest.py` gains `client` (a `TestClient` of `main.app` on `database`, without running startup) and `sign_in(name="Ada Example", id="user-1") -> dict[str, str]`, which gives headers.

A linked record appears in a record as a `Ref`. `changes_between` compares only the id of a `Ref`, as a teammate may rename the linked record during the save, and writes only its name. Dates are written as ISO text. `save_record` first locks the row, then reads the record, updates it, reads it again and compares. Lock with `lock_record(write, table, record_id)`, which runs `select(table.c.id).where(table.c.id == record_id).with_for_update()` and raises the 404. Without the lock, two people saving at once on Postgres can change a record with no history entry. Lock that plain select, not the joined one, as Postgres refuses `FOR UPDATE` on an outer join. SQLite ignores it. Every route that reads a record to decide what to write takes the lock first. Only if something changed does it set `changed_by` and `changed_at` and write history. If the stage changed it fills `from_stage` and `to_stage`.

- [ ] **Step 1: Write the failing tests**
  - `test_added_organization_is_listed`: `POST` gives 201; the list has it, with `added_by == "Ada Example"` and `added_at` ending in `Z` or `+00:00`.
  - `test_text_is_tidied`: `{"name": "  Acme  ", "industry": "  "}` gives `"Acme"` and `None`.
  - `test_bad_names_are_refused`: `""`, `"   "`, 201 characters and `"a\u0000b"` give 422.
  - `test_websites`: `acme.com` gives `https://acme.com`; `http://acme.com/x` is unchanged; `javascript:alert(1)`, `ftp://acme.com` and `not a site` give 422.
  - `test_an_edit_is_in_the_history`: Ada adds, Sam changes the industry from `Retail` to `Energy`. The newest entry is `changed` by Sam with `[{"field": "industry", "old": "Retail", "new": "Energy"}]`. The oldest is `added` by Ada. The record shows `added_by` Ada and `changed_by` Sam.
  - `test_two_saves_at_once_are_both_in_the_history`: Ada's transaction changes the industry from `Retail` to `Energy` and waits before it commits; Sam's thread saves `Retail` meanwhile. After both, the history has `Retail` to `Energy` by Ada, then `Energy` to `Retail` by Sam. Skip it on SQLite, giving the reason.
  - `test_saving_without_a_change_adds_nothing`: the same `PUT` with extra spaces round the name leaves one entry, and `changed_at` and `changed_by` as they were.
  - `test_a_renamed_person_shows_by_the_new_name_everywhere`: the same id signs in with a new name and changes one record; an older record shows the new name.
  - `test_a_person_named_in_the_request_is_ignored`: a body with `added_by` still shows the signed-in person.
  - `test_deleting_an_organization_keeps_its_contacts_and_deals`: `links` says `{"contacts": 2, "deals": 1}`; after the delete the rows remain with `organization_id` null, each with a history entry `{"field": "organization", "old": "Acme", "new": None}`; the organization's own history rows are gone. Insert the contacts and deals through the tables, as their routes come later.
  - `test_missing_organization_is_a_404` for get, put, delete, links and history. `test_an_id_too_big_for_the_database_is_a_422`: `99999999999`.
  - `test_history_has_no_way_to_change_it`: `POST`, `PUT` and `DELETE` on the history route give 405.
  - `test_auth.py`: name from `user_metadata.display_name`; blank, missing or a number falls back to email; neither gives `Unknown`. Extend the expected answer in `test_good_token_gives_that_user` and its neighbour.
- [ ] **Step 2: Run them.** `uv run pytest tests/backend -v --no-cov`. Expected: the new ones FAIL.
- [ ] **Step 3: Implement.** Add or rename the person with the dialect's own `insert(...).on_conflict_do_update`, chosen by dialect name. Include the section routers in `api` before `app.include_router(api)`. One handler in `main.py` turns `IntegrityError` into a 409 saying `Something this record links to has just been deleted. Reload and try again.` `unlink` needs only a table, a kind and the linked name, so give it small `Section`s for contacts and deals in `organizations.py`; Tasks 7 and 8 replace them with the full ones.
- [ ] **Step 4: Run** `npm run check` and `npm run test:postgres`. `test_every_api_route_refuses_signed_out` covers the new routes by itself. Expected: PASS. **Commit** `Build: Organizations API with who and history`.

### Task 3: Sample data and `npm run seed`

**Files:**

- Create: `backend/sample_data.py`, `backend/seed.py`
- Modify: `backend/main.py` (startup), `package.json`
- Test: `tests/backend/test_sample_data.py`, `tests/backend/test_seed.py`

**Interfaces:**

- Consumes: the tables, `engine()`, `upgrade_database`.
- Produces: `fill_if_new(engine: sa.Engine, now: datetime) -> bool`, true if it filled; `replace_with_sample_data(engine: sa.Engine, now: datetime) -> None`; `python -m backend.seed [--local FILE]` with `main(argv: list[str]) -> int`.

The data is written out by hand, not random: 14 organizations in at least 6 industries, 24 contacts, 32 deals, about 45 activities. Every record is added by the person `sample-data`, named `Sample data`, and has an `added` history entry. Deals also have a history row for each stage they passed through, in time order and never later than `now`.

- [ ] **Step 1: Write the failing tests.** Run the data tests for `now` at noon UTC on each of 2026-01-31, 2026-03-01, 2028-02-29 and 2026-12-31. "Today" is that date.
  - `test_sample_data_fills_every_screen`: every contact status; every stage; wins in the current month and in at least 6 of the 11 before it; at least 4 open deals closing in the next 90 days; 2 to 4 open deals that are late; at least 3 follow-ups 2 to 10 days ahead; at least 2 that are 2 to 10 days overdue; at least 1 done; lost deals lost from at least 2 different stages.
  - `test_nothing_in_the_sample_happened_in_the_future`: no `added_at`, `changed_at`, `happened_at` or history `at` after `now`, and no won or lost deal closing after today.
  - `test_each_deals_stage_entries_lead_to_its_stage`: each `from_stage` is the `to_stage` before it, starting from `new`; the last `to_stage` is the deal's stage.
  - `test_a_new_database_is_filled_once`: true, then false, with the same row counts.
  - `test_an_emptied_database_stays_empty`: fill, delete every record, `fill_if_new` gives false and there are no organizations.
  - `test_two_starts_at_once_fill_once`: two threads with their own engines give one true and one false, with 14 organizations.
  - `test_a_failed_fill_leaves_nothing`: make the last insert raise; there are no rows and no marker, and the next call fills it.
  - `test_replacing_removes_what_was_there`: an organization a person added is gone, and there are 14.
  - `test_records_survive_a_restart`: start the app, add an organization, start it again; it is still there, with the 14.
  - `test_seed.py`. `test_no_terminal_changes_nothing`: with `DATABASE_URL` a Postgres URL and stdin not a terminal, exit code 1, and no engine is made. `test_only_yes_is_accepted`: `y`, `YES`, an empty line and end of input change nothing. `test_yes_resets_the_data`: with a SQLite `DATABASE_URL`, stdin faked as a terminal and the answer `yes`, exit code 0, 14 organizations, and an organization added before is gone. `test_it_names_the_database_without_the_password`: for `postgresql://postgres.abc:s3cr%40t@db.example.com:5432/postgres?password=other`, the output has `db.example.com`, `postgres.abc` and the database name, and neither `s3cr` nor `other`. `test_a_local_file_needs_no_terminal`: `--local` with a new SQLite path fills it without `DATABASE_URL`. `test_local_refuses_a_url`: `--local postgresql://x` exits with 2.
- [ ] **Step 2: Run them.** Expected: FAIL, no module `backend.sample_data`.
- [ ] **Step 3: Implement.** `fill_if_new` opens one transaction and inserts the `app_state` row first. An `IntegrityError` there means someone else has filled it, or is about to: return false. On Postgres the second process waits for the first. Insert each table in one batch, and match new ids with `returning(table.c.id, sort_by_parameter_order=True)`. Month sums go through one helper that never leaves the month and never passes today. In startup, call it after `upgrade_database`.
- [ ] **Step 4: Implement the command.** `"seed": "uv run --env-file .env python -m backend.seed"`, and `"seed:fake": "uv run python -m backend.seed --local dev-fake.db"`. Print host, database and user name from the parsed URL, one by one, never the URL. Check for a terminal before connecting. Then migrate, and replace everything in one transaction: delete children before parents, leave `people` alone, and make sure the marker exists. With `--local` in a terminal, ask too.
- [ ] **Step 5: Run** `npm run check`, `npm run test:postgres`, then `npm run seed:fake < /dev/null`. Expected: PASS, and a message that `dev-fake.db` now has the sample data. **Commit** `Build: sample data and the seed command`.

### Task 4: Shared frontend pieces

**Files:**

- Create: `frontend/src/api/client.ts`, `types.ts`; `frontend/src/ui/format.ts`, `DataTable.tsx`, `Dialog.tsx`, `RecordDialog.tsx`, `DeleteDialog.tsx`, `PageState.tsx`, `ui.css`; `frontend/src/testing/setup.ts`
- Modify: `frontend/src/auth/apiFetch.ts`, `frontend/package.json`, `frontend/vite.config.ts`, `frontend/src/main.tsx`, `frontend/src/theme/tokens.css`, `tokens.test.ts`
- Test: one `.test.ts(x)` beside each

**Interfaces:**

- Produces:

```ts
// auth/apiFetch.ts
apiFetch(path: string, init?: RequestInit): Promise<Response>
// api/client.ts
class ApiError extends Error { status: number }  // message is ready to show
api<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T>
// api/types.ts: the types in "API", written out in full, plus Stage, Status, ActivityType
// ui/format.ts
today(): string                         // the person's own date, "2026-03-01"
addDays(date: string, days: number): string
formatDate(date: string): string        // "Mar 1, 2026"
formatDateTime(at: string): string      // the person's own time zone
formatMoney(dollars: number): string    // "$12,500"
toLocalInput(at: string): string        // for datetime-local
fromLocalInput(value: string): string   // to UTC ISO
// ui
DataTable<T extends { id: number }>(props: {
  label: string; rows: T[]; columns: Column<T>[];
  addLabel: string; onAdd(): void; onEdit(row: T): void; onDelete(row: T): void;
  nameOf(row: T): string; emptyText: string;
  filter?: { control: ReactNode; keeps(row: T): boolean } })
type Column<T> = { id: string; header: string;
  value(row: T): string | number | null; cell?(row: T): ReactNode }  // value sorts and is searched
Dialog(props: { title: string; onClose(): void; children: ReactNode })
RecordDialog(props: { title: string; onSave(form: FormData): Promise<void>; onClose(): void; children: ReactNode })
DeleteDialog(props: { name: string; consequence: () => Promise<string>; onDelete(): Promise<void>; onClose(): void })
PageState(props: { error: Error | null; missingText: string })  // loading when error is null
```

- [ ] **Step 1: Install** the packages listed under "New dependencies" except `@axe-core/playwright`, which Task 21 adds. `testing/setup.ts`, named in Vitest's `setupFiles`, gives jsdom the `showModal` and `close` it lacks on `<dialog>`. Leave `src/testing/**` out of coverage, as it is test code.
- [ ] **Step 2: Write the failing tests**
  - `format`: in both `America/Los_Angeles` and `Pacific/Kiritimati` (`vi.stubEnv("TZ", ...)`), `formatDate("2026-03-01") === "Mar 1, 2026"`. With the clock at `2026-03-01T03:00:00Z`, `today()` is `2026-02-28` in Los Angeles and `2026-03-01` in Kiritimati. `addDays("2028-02-28", 2) === "2028-03-01"`. `fromLocalInput(toLocalInput(at))` gives back the same minute. `formatMoney(0) === "$0"`.
  - `api`: sends JSON; 204 gives `undefined`; a text `detail` becomes the message; a 422 list gives `Check the fields and try again.`; no connection gives `Can't reach Accountable. Check your connection and try again.`; any 500 gives `Something went wrong. Try again.`
  - `DataTable`: clicking a heading sorts up, then down, and sets `aria-sort` on it; empty values come last both ways; text sorts ignoring case; numbers sort as numbers (`2` before `10`); searching `ACM` finds `Acme`; no match says `Nothing matches your search.`; no rows shows `emptyText`; edit and delete buttons are named `Edit Acme` and `Delete Acme`.
  - `RecordDialog`: two quick submits call `onSave` once; a failed save keeps the dialog open with what was typed, and shows the message in an alert; a good save closes it; Escape and Cancel close it without saving.
  - `DeleteDialog`: shows the name and the consequence; Delete is off until the consequence has loaded; if that fails, it shows the error and Delete stays off; Cancel deletes nothing; focus starts on Cancel.
  - `PageState`: loading text; a 404 shows `missingText`; another error shows its message.
- [ ] **Step 3: Run** `npm test -w frontend`. Expected: the new tests FAIL.
- [ ] **Step 4: Implement.** `today()` uses the local year, month and day, never `toISOString()`. `formatDate` formats with `timeZone: "UTC"`. In TanStack Table 9, register `columnFilteringFeature`, `globalFilteringFeature` and `rowSortingFeature` with `tableFeatures` outside the component. Use `row.getAllCells()`, as `getVisibleCells()` needs another feature. Return `undefined` for empty values, with `sortUndefined: "last"`. Give each column a sort function, so that both ways start predictably, and set `sortDescFirst: false`. A heading is a button inside its `th`.
- [ ] **Step 5: Run** `npm run check`. Expected: PASS. **Commit** `Build: shared table, dialogs and formats`.

### Task 5: Navigation and the Organizations table

**Files:**

- Create: `frontend/src/sections.ts`, `frontend/src/api/queries.ts`, `frontend/src/organizations/OrganizationsPage.tsx`, `OrganizationDialog.tsx`, `frontend/src/testing/renderPage.tsx`, `e2e/organizations.spec.ts`
- Modify: `frontend/src/App.tsx`, `App.test.tsx`, `app.css`, `backend/main.py`, `tests/backend/test_health.py`, `playwright.config.ts`, `e2e/sign-in.ts`, `e2e/sign-in.spec.ts`, `e2e/user-menu.spec.ts`
- Delete: `e2e/health.spec.ts`

**Interfaces:**

- Consumes: Task 4's pieces; the organization routes.
- Produces: `sections: { path: string; label: string }[]`, from which the top bar is drawn; `useOrganizations()`; `useRecord<T>(path: string)`; `useChange<Input, Result>(call: (input: Input) => Promise<Result>)`, a mutation that reloads every query on screen when it succeeds; `OrganizationDialog(props: { organization?: Organization; onClose(): void })`; `renderPage(path: string, answers: Record<string, unknown>)`, which renders the signed-in app at a path with fake API answers, keyed `"GET /api/organizations"`.

- [ ] **Step 1: Write the failing tests**
  - `App.test.tsx`: `/` leads to `/organizations`; the top bar links are exactly the built sections, the current one has `aria-current="page"`; an unknown path says the page isn't found and links home; signing in as someone else never shows the last person's lists.
  - `OrganizationsPage.test.tsx`: shows name, website, industry and who added it; saving a new one sends the typed values; the delete dialog for `{contacts: 2, deals: 1}` says both stay without an organization, with right singulars and plurals.
  - `test_health.py`: with `Accept: text/html`, `/organizations/5` gives `index.html`; with `Accept: */*`, `/assets/gone.js` and `/api/nothing` give 404; `/api/health/` is still a 404.
  - `e2e/organizations.spec.ts`: add, find by searching, sort, edit, reload and still there, delete after the dialog asks. Sample rows show `Sample data`; the new one shows `Ada Example`. Cancel in the delete dialog keeps the record.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement the shell.** Use `BrowserRouter` inside `App`, below `SessionGate`, so that a link opened signed out leads to its page after signing in. Make one `QueryClient` per signed-in person, keyed by user id, which reloads what is on screen when the person comes back to the window, and one retry for a failed load unless the answer was a 4xx. Remove the Home page and `useConnection`; keep `/api/health`, which Playwright and ui-check use. In `backend/main.py` replace the static mount with `app.frontend("/", directory=dist)`, FastAPI's own way to serve a single-page app, and create the app with `redirect_slashes=False`.
- [ ] **Step 4: Update the end-to-end helpers.** `signIn` waits for the user menu button, not `Connected`. Set `workers: 1` in `playwright.config.ts`, as every test shares one database. Add to the shared `test` a check that fails on any console error or page error, with an option `expectedErrors: RegExp[]` for tests that cause a 400 or 401 on purpose. Put this check and the one for other hosts in one function, `watch(context: BrowserContext, expectedErrors: RegExp[])`, so that a test with two people can use it for both. In `user-menu.spec.ts`, tab until the menu button has focus, as links now come before it, block `**/api/**` in the 401 test so that it works on any page, and put the tabbing test's extra button at the start of `main`, not the end.
- [ ] **Step 5: Implement the Organizations table and dialog.** Clicking a name opens `/organizations/:id`, which Task 6 builds; until then it shows the not found page.
- [ ] **Step 6: Run** `npm run check`. Expected: PASS. **Commit** `Build: navigation and the Organizations table`.

### Task 6: The organization page and its history

**Files:**

- Create: `frontend/src/api/labels.ts`, `frontend/src/organizations/OrganizationPage.tsx`, `frontend/src/ui/History.tsx`, `frontend/src/ui/AddedBy.tsx`, and their tests
- Modify: `frontend/src/App.tsx`, `e2e/organizations.spec.ts`, `docs/STATUS.md`, `docs/specs/`

**Interfaces:**

- Produces, in `frontend/src/api/labels.ts`: `stages: { id: Stage; label: string; probability: number }[]` in board order, `statusLabels: Record<Status, string>` and `activityLabels: Record<ActivityType, string>`. These are the only copies; later tasks use them.
- Produces: `History(props: { path: string })`, which loads `${path}/history`; `AddedBy(props: { record: Audit })`; `fieldLabels: Record<string, string>` and `formatValue(field: string, value: unknown): string` in `History.tsx`.

- [ ] **Step 1: Write the failing tests**
  - `History`: an `added` entry names the person; a change shows the field's label with old and new; money, dates, stages, statuses and yes or no are formatted; an empty old or new value says so in words; the order is as given; there are no buttons.
  - `OrganizationPage`: shows every field, who added it and who last changed it; the website link starts with `http` and has `rel="noreferrer"`; notes keep their line breaks; edit opens the dialog; delete returns to the list; a 404 says the organization no longer exists and links to the list.
  - End to end: open from the table, edit the industry, see old and new in the history with `Ada Example`; save again unchanged and there is no new entry; reload the page at its own address.
  - End to end, `delete from its own page`: delete the organization from its page; the list shows without it, and the console has no errors.
  - End to end, `a record deleted by a teammate`: open the edit dialog, delete the record with a direct API call, press Save; the dialog shows a message and stays open. List `/404/` in `expectedErrors`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** After a delete from a record's page, go to the list and drop the record's own queries before the reload, so that nothing asks for the deleted record. Contacts and deals are added to this page in Task 11; don't mention them yet.
- [ ] **Step 4: Update `docs/STATUS.md`**: the foundation, the new commands, no more Home page. Search `docs/` for `Connected`, `Home` and `health.spec.ts`.
- [ ] **Step 5: Run** `npm run check` and `npm run test:postgres`. Expected: PASS. **Commit** `Build: the organization page and history`.

## Slice 2: `mvp-contacts-deals`

### Task 7: Contacts API

**Files:**

- Create: `backend/contacts.py`, `tests/backend/test_contacts.py`
- Modify: `backend/main.py`, `backend/organizations.py`, `backend/records.py`

**Interfaces:**

- Consumes: everything Task 2 produces. Read its tests for how to use it.
- Produces: in `records.py`, `linked_record(connection, table: sa.Table, record_id: int | None) -> None`, which raises a 422 saying `That organization no longer exists. Choose another.`, naming the table's kind of record, when the id is given and no such row exists. It locks the row, so call it for the organization, then the contact, before locking the record being saved. In `contacts.py`, `router`; `CONTACTS: Section` with fields `name, email, phone, job_title, organization, status`.

- [ ] **Step 1: Write the failing tests**
  - `test_a_contact_shows_its_organization`: `organization == {"id": ..., "name": "Acme"}`.
  - `test_moving_to_another_organization_is_in_the_history_by_name`: `{"field": "organization", "old": "Acme", "new": "Bolt"}`. Moving between two organizations both named `Acme` still adds an entry.
  - `test_bad_contacts_are_refused`: status `vip`, email `not-an-email` and an organization that doesn't exist give 422. The last says `That organization no longer exists. Choose another.`
  - `test_deleting_a_contact_keeps_its_deals`: `links` counts deals and activities; the deal stays with no contact and has a history entry; the contact's activities and history are gone.
  - `test_the_list_runs_the_same_number_of_queries_for_any_length`: count statements with a SQLAlchemy event for 1 and for 20 contacts.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Email must match `^[^\s@]+@[^\s@]+$`. Use `CONTACTS` in `organizations.py` in place of its small stand-in.
- [ ] **Step 4: Run** `npm run check`. Expected: PASS. **Commit** `Build: Contacts API`.

### Task 8: Deals API

**Files:**

- Create: `backend/deals.py`, `tests/backend/test_deals.py`
- Modify: `backend/main.py`, `backend/organizations.py`, `backend/contacts.py`

**Interfaces:**

- Consumes: Task 2's functions, and `linked_record` from Task 7.
- Produces: `router`; `DEALS: Section` with fields `name, organization, contact, stage, value, probability, close_date`; `USUAL_PROBABILITY: dict[str, int]`; `OPEN_STAGES: tuple[str, ...]`; `top_of(connection, stage: str) -> int`.

Read "Rules for deals" under "API".

- [ ] **Step 1: Write the failing tests**
  - `test_usual_probability`: for each stage with `probability: null`, 10, 25, 50, 75, 100, 0.
  - `test_a_probability_set_by_hand_is_kept`: 60 on Proposal stays 60 after changing the name.
  - `test_won_is_always_100_and_lost_always_0`: sending 40 gives 100 and 0.
  - `test_two_stage_changes_at_once_are_both_recorded`: as Task 2's two-saves test, with stages New to Won, then a save still at New. The history ends at the stage the deal has. Skip it on SQLite.
  - `test_a_stage_change_is_recorded`: one history row with changes for `stage` and `probability`, `from_stage == "proposal"`, `to_stage == "negotiation"`. A name change has neither.
  - `test_new_deals_go_to_the_top_of_their_column`: two added at Proposal; the second has the smaller `position`. Changing a deal's stage in a `PUT` puts it on top of its new column; other changes leave `position` alone.
  - `test_position_is_not_in_the_history`.
  - `test_bad_deals_are_refused`: value `-1`, `1000000001` and `10.5`; probability `101`; no close date; an organization or contact that doesn't exist.
  - `test_deleting_a_deal_removes_its_activities_and_history`, with `links == {"activities": 2}` before.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement**, and replace the last stand-ins in `organizations.py` and `contacts.py` with `DEALS`. `deals.py` must not import `contacts.py` or `organizations.py`, as they import it. Call `lock_record` before working out whether the stage changed.
- [ ] **Step 4: Run** `npm run check` and `npm run test:postgres`. Expected: PASS. **Commit** `Build: Deals API`.

### Task 9: Contacts pages

**Files:**

- Create: `frontend/src/contacts/ContactsPage.tsx`, `ContactPage.tsx`, `ContactDialog.tsx`, tests, `e2e/contacts.spec.ts`
- Modify: `frontend/src/sections.ts`, `App.tsx`, `api/queries.ts`

**Interfaces:**

- Consumes: Task 4 and 5 pieces, `History`, `AddedBy`.
- Produces: `useContacts()`; `ContactDialog(props: { contact?: Contact; organizationId?: number; onClose(): void })`. Uses `statusLabels` from `api/labels.ts`.

- [ ] **Step 1: Write the failing tests**
  - The filter offers All, Lead, Qualified and Customer. Choosing Lead shows only leads, and works together with the search box.
  - A new contact starts as a lead. The organization is a native select, with a choice for none.
  - A contact whose organization is empty can be edited and saved.
  - The delete dialog for `{deals: 1, activities: 3}` says the deal stays without a contact, and the 3 activities are deleted.
  - The page links to the organization; email is a `mailto:` link.
  - End to end: add a lead, filter, search, sort, edit to customer, reload, see the change in the history, delete.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The timeline comes in slice 3; don't mention it yet.
- [ ] **Step 4: Run** `npm run check`. Expected: PASS. **Commit** `Build: Contacts`.

### Task 10: Deals pages

**Files:**

- Create: `frontend/src/deals/DealsPage.tsx`, `DealPage.tsx`, `DealDialog.tsx`, `stages.ts`, tests, `e2e/deals.spec.ts`
- Modify: `frontend/src/sections.ts`, `App.tsx`, `api/queries.ts`

**Interfaces:**

- Produces: `useDeals()`; `DealDialog(props: { deal?: Deal; stage?: Stage; organizationId?: number; contactId?: number; onClose(): void })`; in `stages.ts`, which uses `stages` from `api/labels.ts`: `isOpen(stage: Stage): boolean`, `isLate(deal: Deal, today: string): boolean`, `expectedRevenue(deals: Deal[]): number`.

- [ ] **Step 1: Write the failing tests**
  - `isLate`: open and closing yesterday is true; closing today is false; won and closing yesterday is false.
  - `expectedRevenue`: `[{value: 333, probability: 10}, {value: 333, probability: 25}]` gives `117` (116.55, rounded once); no deals gives `0`.
  - Dialog: a new deal starts at New, 10%, closing 30 days from today. Choosing Proposal sets 50. Typing 60 and saving sends 60. Choosing Won sets 100, turns the field off and sets the close date to today, and the date can't be later than today. Choosing Lost sets 0 in the same way. Opened with `stage="won"`, as the board does, it starts at 100% with today's date.
  - Editing a won deal's name doesn't change its close date.
  - The table shows a late deal with words as well as color. Stage sorts in board order, not by letter.
  - End to end: add, search, sort by value, change stage, reload, see stage and probability in the table and the history, delete.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Allow `Column.value` to give the stage's order, and add an optional `searchText?(row: T): string` to `Column<T>` so that the stage's label is what search finds. A disabled input isn't in `FormData`; send the probability from the form's state.
- [ ] **Step 4: Run** `npm run check`. Expected: PASS. **Commit** `Build: Deals`.

### Task 11: Linked records on each page

**Files:**

- Create: `frontend/src/ui/LinkedList.tsx`, its test, `e2e/linked-records.spec.ts`
- Modify: `OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` and their tests, `docs/STATUS.md`, `docs/specs/`

**Interfaces:**

- Produces: `LinkedList(props: { title: string; emptyText: string; items: { id: number; to: string; name: string; detail?: ReactNode }[] | undefined; error?: Error | null; addLabel?: string; onAdd?(): void })`.

- [ ] **Step 1: Write the failing tests**
  - The organization page lists its contacts and deals only, each linking to its page. The contact page lists its deals. The deal page links to its organization and contact.
  - Adding a contact from an organization's page starts with that organization chosen; the same for a deal from an organization or a contact.
  - End to end: delete an organization that has a contact and a deal. The dialog gives the right counts; both records remain, with no organization, and their histories say who did it.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** by filtering `useContacts()` and `useDeals()` in the browser. No new routes.
- [ ] **Step 4: Update `docs/STATUS.md`**, then **run** `npm run check` and `npm run test:postgres`. Expected: PASS. **Commit** `Build: linked records`.

## Slice 3: `mvp-activities`

### Task 12: Activities API

**Files:**

- Create: `backend/activities.py`, `tests/backend/test_activities.py`
- Modify: `backend/main.py`

**Interfaces:**

- Consumes: `Write`, `writing`, `lock_record`, `lock_to_link` (the lock in `linked_record`, without its message), `insert_record`, `record_history`, `activity_note`, `changes_between`, `get_record`.
- Produces: `router`; `select_activities() -> sa.Select`, joined with names; `to_activity(row) -> dict[str, Any]`.

- [ ] **Step 1: Write the failing tests**
  - `test_an_activity_belongs_to_one_record`: with neither or both of `contact_id` and `deal_id`, 422. With one that doesn't exist, 422.
  - `test_logging_a_call_is_in_the_deals_history`: action `activity_added`, note `Call: Agreed the price`.
  - `test_editing_and_deleting_are_in_the_history`: `activity_changed` with the old and new `description`; `activity_deleted` with the note. Both by the person who did it. The deal's own `changed_by` stays as it was.
  - `test_saving_an_activity_unchanged_adds_nothing`: added with `happened_at` `...10:15:42Z`, it comes back as `10:15:00`; sending that back adds no entry.
  - `test_done_needs_a_follow_up_date`: `done: true` with no date is saved as false. Removing the date also clears done.
  - `test_marking_done_changes_only_done`: another person edits the description first; `PUT .../done` keeps their text.
  - `test_a_time_without_a_zone_is_refused`: 422.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The parent never changes after adding.
- [ ] **Step 4: Run** `npm run check`. Expected: PASS. **Commit** `Build: Activities API`.

### Task 13: Timeline API

**Files:**

- Create: `backend/timeline.py`, `tests/backend/test_timeline.py`
- Modify: `backend/main.py`

**Interfaces:**

- Consumes: `select_activities`, `to_activity`, the `history` table.
- Produces: `router`; `activity_items(connection, *where) -> list[dict]` and `stage_items(connection, *where) -> list[dict]`, both `TimelineItem`s; `newest_first(items: list[dict]) -> list[dict]`.

- [ ] **Step 1: Write the failing tests**
  - `test_the_newest_is_first`: activities and stage entries are mixed by time. An activity logged today that happened last week comes after this week's.
  - `test_a_stage_change_is_in_the_timeline`: `from_stage`, `to_stage`, `person` and `deal` as given.
  - `test_a_contacts_timeline_includes_their_deals`: a call on the contact, a note on a deal whose main contact they are, and that deal's stage change are all there. A deal with another contact at the same organization is not.
  - `test_a_name_change_is_not_in_the_timeline`.
  - `test_missing_records_are_a_404`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** with two queries, plus the check that the record exists. At equal times, changes of stage come first, then the highest id.
- [ ] **Step 4: Run** `npm run check` and `npm run test:postgres`. Expected: PASS. **Commit** `Build: Timeline API`.

### Task 14: Timelines and follow-ups on the pages

**Files:**

- Create: `frontend/src/activities/Timeline.tsx`, `TimelineEntry.tsx`, `ActivityDialog.tsx`, `FollowUp.tsx`, tests, `e2e/activities.spec.ts`
- Modify: `ContactPage.tsx`, `DealPage.tsx`, `docs/STATUS.md`, `docs/specs/`

**Interfaces:**

- Produces: `Timeline(props: { path: string })`; `TimelineEntry(props: { item: TimelineItem; showRecord?: boolean })`; `FollowUp(props: { activity: Activity })`, which shows the date, whether it is overdue, and a checkbox for done; `isOverdue(activity: Activity, today: string): boolean`; `ActivityDialog(props: { activity?: Activity; contactId?: number; dealId?: number; onClose(): void })`.

- [ ] **Step 1: Write the failing tests**
  - `isOverdue`: yesterday and not done is true; today is false; yesterday and done is false.
  - A stage entry reads `Moved from Proposal to Negotiation`, names who moved it and has no edit or delete.
  - An activity shows type, description, time, who added it, and its follow-up. On a contact's page, one from a deal links to that deal.
  - The dialog starts with the time now. The done checkbox shows only with a follow-up date. An edit without touching the time sends the same minute back.
  - Marking done calls `PUT /api/activities/{id}/done`. If it fails, the checkbox goes back and a message shows.
  - The delete dialog says the activity goes and its contact or deal stays.
  - End to end: log a call with a follow-up on a deal; it is first in the timeline; edit it; mark it done; change the stage in the form and see the entry; reload; delete the activity. The history shows each step.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The timeline and the history are separate parts of the page, each with its heading.
- [ ] **Step 4: Update `docs/STATUS.md`**, then **run** `npm run check`. Expected: PASS. **Commit** `Build: timelines and follow-ups`.

## Slice 4: `mvp-pipeline-dashboard`

### Task 15: Moving a deal

**Files:**

- Modify: `backend/deals.py`
- Test: `tests/backend/test_moving_deals.py`

**Interfaces:**

- Consumes: `save_record`, `DEALS`, `USUAL_PROBABILITY`.
- Produces: `POST /api/deals/{id}/move`, body `{stage, before_id?, today}`. `before_id` is the card that will be just below; null means the end of the column.

- [ ] **Step 1: Write the failing tests.** `order(stage)` is the names in a column by `position`, then `id`.
  - `test_a_card_goes_where_it_is_dropped`: for A, B, C, moving C before A gives C, A, B; before B gives A, C, B; A to the end gives B, C, A. The same three from another column.
  - `test_cards_with_the_same_position_keep_their_order`: three cards all at position 0, and a fourth dropped before the second, gives 1, 4, 2, 3.
  - `test_moving_within_a_column_is_not_a_change`: no history entry, the same `changed_at`, and a probability set by hand is kept.
  - `test_moving_to_another_stage`: probability 60 at Proposal becomes 75 at Negotiation; one history entry and one stage entry, by the person who moved it.
  - `test_winning_sets_the_close_date`: `close_date == today` as sent, for Won and for Lost, and it is in the same history entry. Moving back to Proposal keeps that date and sets 50.
  - `test_a_card_it_was_dropped_on_has_gone`: `before_id` was deleted or is now in another column; the card goes to the end, with a 200. `before_id` equal to the card itself leaves the order alone.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Lock every deal in id order before reading the stage: locking the moved one first could deadlock with another move, or with deleting an organization or contact, and locking only the column would misplace a card that arrives during the wait. Update the moved deal once only, as a second update makes Postgres lock its organization and contact. With `p` the position of the card below: add 2 to the position of every other card in the column after it or equal to it in (`position`, `id`) order, in one `UPDATE`, then give the moved card `p + 1`. This holds even when positions tie. At the end of a column, use `max(position) + 1`, or 0 if it is empty.
- [ ] **Step 4: Run** `npm run check` and `npm run test:postgres`. Expected: PASS. **Commit** `Build: moving deals`.

### Task 16: The pipeline board

**Files:**

- Create: `frontend/src/pipeline/PipelinePage.tsx`, `Column.tsx`, `Card.tsx`, `board.ts`, `useMoveDeal.ts`, tests, `e2e/pipeline.spec.ts`
- Modify: `frontend/src/sections.ts`, `App.tsx`

**Interfaces:**

- Consumes: `useDeals`, `DealDialog` with `stage`, `stages`, `isOpen`, `isLate`, `expectedRevenue`, the move route.
- Produces, in `board.ts`: `columnOf(deals: Deal[], stage: Stage): Deal[]` in order; `cardBelow(deals: Deal[], id: number, stage: Stage, index: number): number | null`; `moveCard(deals: Deal[], id: number, stage: Stage, beforeId: number | null, today: string): Deal[]`. `useMoveDeal()` returns `{ move, error }`.

- [ ] **Step 1: Write the failing tests**
  - `cardBelow`: ignores the moved card itself, so moving down within a column lands where it was dropped. Past the end gives `null`.
  - `moveCard`: gives the same order, stage, probability and close date as Task 15's rules, for its first two tests and for Won.
  - Totals: the board counts open deals only. A column shows its own value and expected revenue.
  - `useMoveDeal`: the list changes before the server answers; two quick moves are sent one after the other, and the first answer doesn't undo the second; a failed move puts its card back and gives a message. Move A, then B, and make A fail while B waits: A goes back, B stays moved, and the totals fit both.
  - The Add button in a column opens the dialog at that stage.
  - End to end, by mouse: drag to Negotiation; the totals change at once; reload; the card, the Deals table and the history agree. Drag a card higher in its own column; reload; it stays. A late card says so.
  - End to end, by keyboard: focus a card, Space, right arrow, Space; it is in the next column after a reload.
  - End to end: add a deal in the Proposal column; it is at the top of that column.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The whole card is the drag handle. Spread `dragHandleProps`, then set `role="group"` and an `aria-label`, as the default `role="button"` can't hold the link to the deal. Keep the library's screen reader messages, using deal and column names. In `useMoveDeal`: cancel running loads of the deals, update the cached list, and use the mutation's `scope: { id: "board" }` so that moves run in order. Reload only when no other move is waiting. To undo a failed move, start from the last list the server gave and apply the moves still waiting; restoring a list saved before the move would undo the others too.
- [ ] **Step 4: Run** `npm run check`. Expected: PASS. **Commit** `Build: the pipeline board`.

### Task 17: Dashboard API

**Files:**

- Create: `backend/dashboard.py`, `tests/backend/test_dashboard.py`
- Modify: `backend/main.py`

**Interfaces:**

- Consumes: `activity_items`, `stage_items`, `newest_first`, `select_activities`, `to_activity`, `OPEN_STAGES`, `STAGES`.
- Produces: `GET /api/dashboard?today=YYYY-MM-DD`; pure functions `won_by_month(deals, today: date) -> list[dict]`, `open_totals(deals) -> dict`, `stage_totals(deals) -> list[dict]`, `funnel(deals, lost_from: dict[int, str]) -> list[dict]`.

- [ ] **Step 1: Write the failing tests**
  - `test_won_by_month`: `today` 2026-03-31 gives 12 months from `2025-04` to `2026-03`, months with nothing as 0. A deal won on 2025-03-31 is left out. One won on 2026-03-01 counts in `2026-03`.
  - `test_open_totals`: 333 at 10% and 333 at 25% give value 666 and expected 117. Won and lost deals don't count.
  - `test_funnel`: open New 100, open Proposal 200, Won 300, Lost from Negotiation 400, Lost with no stage entry 50. Values: New 1050, Qualified 900, Proposal 900, Negotiation 700, Won 300. A deal won and then lost counts up to Negotiation, not Won.
  - `test_recent`: the newest 10 of activities and stage changes together. An activity with a time in the future isn't in it.
  - `test_follow_ups`: not done only, earliest date first, with contact or deal.
  - `test_winning_a_deal_changes_the_dashboard`: through the API, before and after a move to Won.
  - `test_an_empty_database_gives_zeros_and_empty_lists`. `test_today_is_required`: 422.
  - `test_the_dashboard_runs_at_most_six_queries`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Load every deal's few columns once, and calculate in Python. For `recent`, read only the newest 10 activities and the newest 10 changes of stage, each in the order of `newest_first`, then merge them and keep 10. For lost deals, `lost_from` is the `from_stage` of the latest history row with `to_stage == "lost"`.
- [ ] **Step 4: Run** `npm run check` and `npm run test:postgres`. Expected: PASS. **Commit** `Build: Dashboard API`.

### Task 18: The dashboard

**Files:**

- Create: `frontend/src/dashboard/DashboardPage.tsx`, `RevenueChart.tsx`, `DealsWonChart.tsx`, `Funnel.tsx`, `Figures.tsx`, `FollowUps.tsx`, `RecentActivity.tsx`, `ChartFigure.tsx`, tests, `e2e/dashboard.spec.ts`
- Modify: `frontend/src/sections.ts`, `App.tsx`, `App.test.tsx`, `theme/tokens.css`, `tokens.test.ts`, `docs/STATUS.md`, `docs/specs/`

**Interfaces:**

- Consumes: the dashboard route, `TimelineEntry` with `showRecord`, `FollowUp`, `isOverdue`.
- Produces: `useDashboard()`; `ChartFigure(props: { title: string; unit: string; months: Month[]; figureOf(month: Month): string; children: ReactElement })`, a heading and a chart, with the same figures as a table for screen readers.

The approved mockup decides the layout and which chart shows what. There must be a line chart, a bar chart and a visual of the pipeline. By default, revenue by month is the line, deals won by month the bars, and the funnel the pipeline visual. If the mockup differs, change the components, not the API.

- [ ] **Step 1: Write the failing tests**
  - `/` shows the dashboard, first in the top bar, and no longer leads to Organizations.
  - Each chart's table has the given figures; money has `$`; months read as `Mar 2026`.
  - Follow-ups are split into overdue and upcoming; today's is upcoming; each links to its contact or deal. Marking one done removes it.
  - With no data, every part says so in words and nothing breaks.
  - End to end: read the open pipeline and this month's revenue; mark a deal won on the board; both change by its value. Log a follow-up for tomorrow; it is in upcoming; mark it done; it goes.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Give `ResponsiveContainer` an `initialDimension`, as jsdom can't measure. Turn off chart animation when the device asks for reduced motion. Take colors from the tokens as CSS variables, so that charts follow the theme at once. Extend `tokens.test.ts`: 3:1 for the line, bars and controls on their panel, and 4.5:1 for the text on each stage heading, in both themes. The funnel's fills don't have to meet 3:1, as `docs/specs/look-and-feel.md` explains.
- [ ] **Step 4: Update `docs/STATUS.md`** and the "Home page" part of `docs/specs/sign-in.md`, then **run** `npm run check`. Expected: PASS. **Commit** `Build: the dashboard`.

## Slice 5: `mvp-search`

### Task 19: Search API

**Files:**

- Create: `backend/search.py`, `tests/backend/test_search.py`
- Modify: `backend/main.py`

**Interfaces:**

- Produces: `GET /api/search?q=`, giving up to 6 of each kind: organizations, then contacts, then deals. `detail` is the industry for an organization, and the organization's name for a contact or deal.

- [ ] **Step 1: Write the failing tests**
  - `test_finds_part_of_a_name_in_any_case`: `aCm` finds an organization, a contact and a deal with `Acme` in the name.
  - `test_accents_and_case`: `éco` finds `ÉCOLE`.
  - `test_wildcards_are_plain_text`: with `50% off`, `50 off`, `a_b` and `axb`: `50%` finds only the first and `a_b` only the third. `/` and `\` find only names that have them.
  - `test_nothing_to_search_for`: `""` and `"   "` give `[]`. 201 characters or a `\u0000` give 422.
  - `test_only_names_are_searched`: a word found only in notes gives `[]`.
  - `test_at_most_six_of_each_kind`: names starting with the text come before the others.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** with three queries, using `icontains(term, autoescape=True)`. Put names that start with the text first, with `istartswith(term, autoescape=True)` in a `case`.
- [ ] **Step 4: Run** `npm run check` and `npm run test:postgres`. Expected: PASS. **Commit** `Build: Search API`.

### Task 20: The search box

**Files:**

- Create: `frontend/src/search/SearchBox.tsx`, `search.css`, its test, `e2e/search.spec.ts`
- Modify: `frontend/src/App.tsx`

**Interfaces:**

- Produces: `SearchBox()`, in the top bar of every page.

It is a labelled search input with a list of ordinary links under it, grouped by kind. Tab moves through them. Down and up arrows do too. Enter in the box opens the first result.

- [ ] **Step 1: Write the failing tests**
  - Typing asks the API once, 200 ms after the last letter. A slow answer to an earlier text never replaces a later one.
  - Choosing a result goes to its page, empties the box and closes the list. So do Enter and the arrow keys. Escape, Tab past the end and a click elsewhere close the list.
  - No results says so, an error says so, and the number of results is announced to screen readers.
  - End to end: from the pipeline page, find a sample organization, a contact and a deal by part of the name in the wrong case, and open each.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run check`. Expected: PASS. **Commit** `Build: the search box`.

### Task 21: Whole-app checks

**Files:**

- Create: `e2e/every-page.spec.ts`, `e2e/two-people.spec.ts`
- Modify: `package.json`, `e2e/sign-in.spec.ts`

- [ ] **Step 1: Add `@axe-core/playwright`**, then write `every-page.spec.ts`. In light and in dark, for the sign-in screen, all five sections, one page of each record, and the add and delete dialogs: axe finds no `wcag2a`, `wcag2aa`, `wcag21a` or `wcag21aa` problem, the page is not wider than a 1280 pixel window, and the console has no errors.
- [ ] **Step 2: Write `two-people.spec.ts`.** Ada and Sam have separate browser contexts, each passed to `watch` from `e2e/sign-in.ts`. Each adds a contact; after a reload each sees the other's, with `Ada Example` and `sam@example.com` as who added them. Both open the edit form of one deal, then Ada saves, then Sam saves: the last save wins, and the history has both changes with the right names.
- [ ] **Step 3: Extend `sign-in.spec.ts`.** Signed out, every page address shows the sign-in screen. A link to a record opened signed out leads to that record after signing in.
- [ ] **Step 4: Run** `npm run check`. A test that fails here has found a bug: fix the app, not the test. Expected: PASS. **Commit** `Test: every page, two people`.

### Task 22: A real walk through, and the docs

**Files:**

- Modify: `docs/spec.md`, `docs/specs/`, `docs/STATUS.md`, and code only where the walk finds a problem

- [ ] **Step 1: Walk through it.** Reset with `npm run seed:fake`, start `npm run dev:fake` and use a browser as a salesperson would. In each section: add, search, sort, filter, edit, delete and cancel a delete. Then drag by mouse and by keyboard, win a deal and see the dashboard change, log and finish a follow-up, use the search box, read a history, sign in as the second person, and stop and restart the app. Look at each screen in light and dark. Watch the console. Write down what is wrong, and fix it with a test for each.
- [ ] **Step 2: Update the docs.** Check `docs/spec.md` and every file in `docs/specs/` against what was built. `docs/STATUS.md`: what is done, and the commands. Search `docs/` for files and commands that are gone.
- [ ] **Step 3: Run** `npm run check` and `npm run test:postgres`. Expected: PASS. **Commit** `Test: walk through fixes and docs`.

---

## Risks

- **The live database changes when this is merged and deployed,** or when someone runs `npm run dev` on one of these branches: the new tables are made and the sample data is added. No agent does that. The owner decides when.
- **`npm run seed` can wipe the team's data.** It names the database, needs `yes` typed in a terminal, and replaces everything in one transaction, so a failure changes nothing.
- **Supabase's Data API must stay off,** as `docs/STATUS.md` says. Migration 0003 also turns on row-level security for every table, with no policies, so with the Data API on, someone with the publishable key would still read and change nothing. That is the second lock, not a reason to leave the first one open. A new table needs it in its own migration; a test on Postgres fails without it. Only the owner can check the Data API, and should before deploying.
- **Names come from the sign-in token,** which can be up to an hour old, and people can change their own display name in Supabase. A name is refreshed when that person next changes something. The id behind it can't be faked.
- **Two processes migrating a SQLite file at once can fail.** Only tests and `dev:fake` use SQLite, with one process. Postgres is locked.
- **Lists load whole.** This is fine for a few thousand records on one small instance. After that, tables need paging.
- **The first visit after Render sleeps is slow.** The first start also fills the database, in about ten batches rather than one query per record.
- **@hello-pangea/dnd is quiet,** and TanStack Table 9 and React Router 8 are new major versions. The board's rules are in `board.ts`, away from the library, so changing library touches three files.
- **The sample data gets old.** Dates are right on the day it is loaded; weeks later more of it is overdue. `npm run seed` refreshes it.

## Proof

**Unit tests** (`npm run test:unit`): pytest on SQLite for the API's rules, history, sample data and the seed command; Vitest for components, dates, money and the board's rules. **On Postgres** (`npm run test:postgres`): the same backend tests. **End to end** (`npm run test:e2e`): the built app on a new SQLite file with the fake Supabase. Every one of these tests also fails on a console error or a request to another host.

| #   | Success criterion                                       | Proved by                                                                                                                                     |
| --- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | One command, sign in, dashboard, sample data everywhere | `test_sample_data_fills_every_screen`; `dashboard.spec.ts`; the walk (Task 22). Starting against Supabase with `npm run dev` is for the owner |
| 2   | Add, search, sort, edit, delete, kept; reset asks first | `organizations`, `contacts` and `deals.spec.ts`; `test_records_survive_a_restart`; `test_seed.py`; `test_replacing_removes_what_was_there`    |
| 3   | Status filter and linked records                        | `contacts.spec.ts`; `linked-records.spec.ts`                                                                                                  |
| 4   | Pipeline                                                | `pipeline.spec.ts`; `board.test.ts`; `test_moving_deals.py`                                                                                   |
| 5   | Timelines and follow-ups                                | `activities.spec.ts`; `test_timeline.py`; `dashboard.spec.ts`                                                                                 |
| 6   | Dashboard figures match                                 | `test_dashboard.py`; `dashboard.spec.ts`                                                                                                      |
| 7   | Looks, light and dark                                   | `every-page.spec.ts`; `tokens.test.ts`; ui-check in each slice; the walk. "Stunning" is for a person to judge, against the mockup             |
| 8   | Search box                                              | `search.spec.ts`; `test_search.py`, on Postgres too                                                                                           |
| 9   | Two people                                              | `two-people.spec.ts`; `organizations.spec.ts` for "Sample data"                                                                               |
| 10  | History                                                 | `test_history.py`; `test_organizations.py`; `test_a_stage_change_is_recorded`; `organizations.spec.ts`                                        |
| 11  | Signed out                                              | `test_every_api_route_refuses_signed_out`; `sign-in.spec.ts`                                                                                  |
| 12  | `npm run check` never touches Supabase                  | The check itself, in CI, with no secrets; the end-to-end guard against other hosts; `conftest.py` sets its own database                       |
| 13  | Used in a real browser                                  | Task 22, and ui-check in each slice                                                                                                           |

## Decisions

What the intent leaves open, what was chosen, and what it costs if it's wrong.

| Decision                                                                                                  | Why                                                                                                                                  | If it's wrong                                                                                     |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Deleting an organization or contact keeps the records linked to it, with the link emptied                 | Deleting one company shouldn't lose deals and revenue. The dialog says so                                                            | Change one function and the dialog's words                                                        |
| A contact's own activities are deleted with them. Activities on their deals stay                          | An activity must belong to something                                                                                                 | As above                                                                                          |
| A contact's timeline includes their deals' activities and stage changes                                   | The intent says "everything that has happened with them"                                                                             | Remove one condition from two queries                                                             |
| Winning or losing a deal sets its close date to today; in the form it can be changed                      | Otherwise a deal won early counts in a future month, and the dashboard wouldn't show it. The history keeps the old date              | A second date column and a migration. A deal moved back to an open stage needs its date set again |
| Won is always 100% and Lost always 0%                                                                     | Any other figure would make column totals wrong                                                                                      | Remove one rule                                                                                   |
| Usual probabilities: 10, 25, 50, 75, 100, 0                                                               | Common, round steps                                                                                                                  | Change two short lists                                                                            |
| Whole US dollars, up to $1 billion                                                                        | Easier to read, and totals are exact                                                                                                 | A migration to cents                                                                              |
| A deal needs a close date. Its organization and contact are optional                                      | The charts and "late" need a date. The links must be allowed to be empty after a delete                                              | A migration if dates become optional                                                              |
| Names of people are kept in a table and updated when they next make a change                              | The app can't ask Supabase for other people's names without a secret key                                                             | Until then, a renamed person shows by their old name                                              |
| History stores the names of linked records as they were                                                   | They may be deleted later                                                                                                            | Old entries can't link to them                                                                    |
| Stage entries in the timeline are read from the history                                                   | One record of the change, so the two can't disagree                                                                                  | A new table                                                                                       |
| The funnel counts won and open deals up to their stage, and lost ones up to the stage they were lost from | "How much value reaches each stage" includes deals lost later                                                                        | Change one function                                                                               |
| Late, overdue and this month follow the person's own date, sent by the browser                            | The server is on UTC, and would be a day out each evening in the US                                                                  | Two people far apart can see different answers for a few hours                                    |
| New deals go to the top of a column                                                                       | They can be seen at once                                                                                                             | Change one line                                                                                   |
| Sorting and searching tables happens in the browser                                                       | Quick and simple for a small team                                                                                                    | Tables need paging in the API                                                                     |
| Search looks at names only, up to 6 of each kind                                                          | The intent says "by part of its name"                                                                                                | Add columns to the query                                                                          |
| `npm run test:postgres`, in Docker, and in CI                                                             | Trying it while planning showed inputs that Postgres refuses and SQLite accepts. It isn't in `npm run check`, so nobody needs Docker | Remove a script and a CI step                                                                     |
| End-to-end tests run one at a time                                                                        | They share a database, so figures would change under each other                                                                      | The checks take longer                                                                            |
| Until slice 4, `/` leads to Organizations                                                                 | The dashboard isn't built and Home has nothing to show                                                                               | Lasts for three slices only                                                                       |
| All tables are made in slice 1                                                                            | One migration, and complete sample data from the start                                                                               | A later change needs a new migration, which is normal                                             |
