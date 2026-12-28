# Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue.

- Dates are set around the day the data is loaded.
- An empty database is filled once, the first time the app starts on it. If people later delete everything, it stays empty.
- Sample records show "Sample data" as who added them.
- `npm run seed` replaces all the data with the sample data. It names the database it will change, never its password, and does nothing unless you type `yes` in a terminal. For any other answer, or without a terminal, it says "Nothing was changed." If anything fails, the data stays as it was. If `DATABASE_URL` is written so that it can't be sure which database it leads to, it refuses and says how to write it. It also refuses while `PGHOSTADDR`, `PGOPTIONS`, `PGPORT` or `PGSERVICE` is set, as they can lead to other data.
- `npm run seed:fake` does the same for the local file that `npm run dev:fake` uses. It asks only in a terminal.
