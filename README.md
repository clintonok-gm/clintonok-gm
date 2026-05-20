# Municipal Meetings

A small Node.js application for preparing municipal meeting agendas and drafting minutes from clerk-entered actions, votes, motions, and comments.

## Run

```powershell
npm start
```

Then open `http://localhost:3000`.

## What It Does

- Creates a new regular meeting from the previous meeting's authority agendas.
- New regular meetings include Airport Authority, Industrial Authority, Public Works Authority, Recreation Authority, Solid Waste Authority, and City Council.
- Each regular authority agenda includes Call to Order, Consent Agenda, Action Items, New Business, Council Comments, Manager's Comments, Audience Participation, and Adjournment.
- Defaults new meetings to the next first or third Tuesday.
- Keeps meeting details, attendees, authority agendas, sections, and agenda items.
- Provides an officials config page for the mayor/chair, four council members, city manager, clerk, and city attorney.
- Automatically includes configured officials in each meeting's attendees.
- Supports multiple agendas inside one meeting, one for each authority with action items.
- Tracks per-authority member and chair titles when the same council members act under different titles.
- Lets the Clerk enter minimal action details: action, motion, second, vote, and comments.
- Limits motion and second dropdowns to the configured voting officials.
- Attaches PDF, DOC, and DOCX documents to individual action items.
- Provides a public presentation view for meeting follow-along, including inline PDF preview where the browser supports it.
- Generates draft minutes grouped by authority from the agenda and action entries.
- Stores each meeting as its own JSON file under `data/meetings/<year>/<meeting-id>.json`.
- Reads the older `data/meetings.json` file only as a migration source when no per-meeting files exist.
- Stores uploaded documents locally in `data/uploads`.
