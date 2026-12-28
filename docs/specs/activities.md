# Activities and follow-ups

## Record

Something that happened, or needs to happen, with a contact or a deal: a type (note, call or email), the contact or deal it relates to, a description, when it happened, and optionally a follow-up date and whether it's done. The contact or deal can't be changed afterwards. The time it happened is kept to the minute.

Adding, editing or deleting an activity just as a teammate deletes its contact or deal says "This contact no longer exists." or "This deal no longer exists." If the activity is already gone, deleted by itself or with its contact or deal, it says "This activity no longer exists."

## Form

"Log activity" on a contact's or deal's page adds an activity to that contact or deal. The dialog is titled "Log activity", or "Edit activity". Its fields are Type, "When it happened", Description, "Follow-up date" and, only when there is a follow-up date, a "Follow-up done" box.

A new activity starts as a note, at the time now. The time can be in the future. Saving an edit without touching the time keeps the exact time it had, even in the hour that comes twice when the clocks go back. If the follow-up date is removed and entered again before saving, the box comes back as it was.

A description that is empty, or only spaces, says "Enter a description." A time that is missing, or a time or follow-up date outside the years 2000 to 2099, isn't saved. The browser says why, in its own words, beside the field.

Saving an edit leaves done as it is unless the box was changed in the form, so an open form can't undo a tick made on the page.

## Timeline

Every contact and deal page has a timeline, newest first by when things happened. At the same time, a change of stage comes above activities, then the last one added is first. "Log activity" adds to it.

- An activity shows its type, description, when it happened, who added it and its follow-up, such as "Call: Agreed the price" with "By Sam Rowe. Follow up Mar 6" under it. It can be edited and deleted. Deleting asks first, in a dialog titled "Delete this activity?", and says that the contact or deal stays, such as "This call will be deleted. The deal Fleet tracking will stay." After that, the keyboard goes to "Log activity".
- A description over 300 characters or 5 lines is cut there, at a word, or inside a very long one, and ends with "…". "Show more" shows all of it, and "Show less" cuts it again and brings its start back into view.
- A contact's timeline also has the activities and changes of stage of the deals they are the contact of. There, each of these links to its deal, such as "By Sam Rowe, for Fleet tracking".
- A deal's change of stage adds an entry by itself, such as "Moved from Proposal to Negotiation", with who moved it. It can't be edited or deleted.
- With nothing in it, the timeline says "Nothing logged yet." While it loads, it says "Loading…". If it can't be loaded, it says why in its own panel, as `docs/specs/tables.md` describes, and the rest of the page still works.
- After any change on the page, the timeline and the history load again.

## Follow-ups

- Only an activity with a follow-up date can be done. Removing the date also clears done.
- It has a box to tick, with "Follow up Mar 12" beside it, "Follow up today" on the day itself, or "Follow-up Mar 12, done" once it's ticked. The year shows only if it isn't the current one.
- A follow-up can be marked done, or not done, in the timeline, and marked done in the dashboard's Follow-ups. If that can't be saved, the box goes back and a message under it says why. The page also loads again, so a change that was saved after all, with only the answer lost, shows without a message. While it saves, another click does nothing. If a teammate has removed the date meanwhile, the follow-up goes away. If they have deleted the activity, its entry goes away.
- It is overdue from the day after its date, by the person's own date. It then says how late it is, in red, such as "Follow up Mar 6, 4 days late", or "1 day late".
- The dashboard shows it until it's marked done.
