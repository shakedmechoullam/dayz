# Dayz (v0.2)

A calm study app for middle-school students: schedule, homework, a study assistant and a personal journal. Hebrew, right-to-left. Built from the handover spec (`dayz_handover_specification_for_claude.md`) and the prototype design.

Dayz is offline-first: everything is saved on the device (localStorage + IndexedDB) and, when signed in with Google, synced to Supabase so phone and computer stay in step. With `js/config.js` left empty it runs in local mode with no login.

**To put it online with Google login, follow [SETUP.md](SETUP.md)** (Hebrew, step by step).

## Cloud

- `js/cloud.js`: Google sign-in and sync. One `items` table (one row per task, event, journal entry, mood, profile, setting) plus a private `media` bucket for photos and voice clips.
- `supabase/schema.sql`: the table, Row Level Security (each user only sees their own rows) and storage rules.
- Offline changes queue and sync when back online. On a new device, an account with data replaces the device data; a brand-new account starts clean (or uploads the device data if it was used before signing in).
- `.github/workflows/pages.yml`: publishes only the app files to GitHub Pages on every push to `main`.
- Tests: `tests/sync-test.html` (sync against a simulated Supabase) and `tests/login-preview.html` (login screen), local server only.

## How to open it

**Option 1:** double-click `index.html` (opens in your browser).

**Option 2 (recommended):** run the small built-in server, then open http://localhost:8080
```bash
perl serve.pl
```
The server makes the "install to home screen" (PWA) and offline mode work. Stop it with Ctrl+C.

## What's inside

| File | What it does |
|---|---|
| `index.html` | The page shell |
| `css/styles.css` | Design system: colours, cards, phone frame on desktop, full screen on mobile |
| `js/data.js` | Icons, illustrations, subjects, moods, date helpers, sample data |
| `js/store.js` | Saving: localStorage, IndexedDB for photos and voice clips, backup export/import |
| `js/ai.js` | The local study assistant (maths solver, summaries, English, 10 grade-8 topics, quizzes) and a safe Markdown renderer |
| `js/app.js` | Screens, modals, actions, reminders |
| `manifest.json`, `sw.js`, `icons/` | Install-as-app and offline support |
| `serve.pl` | Tiny local web server (uses the Perl that ships with macOS) |

No build step and no installs: there is no Node or Python on this Mac, so the app is plain HTML/CSS/JS. When we build the real app, this ports cleanly to React + Vite, and `js/store.js` is the one place to swap for Supabase.

## Spec checklist (phase 1)

- Dates are all dynamic (`new Date()`), sample data is created relative to today
- Markdown renders in the assistant chat (bold, code, lists)
- Phone frame on desktop only; full screen on phones
- Everything is saved, including notification settings and chat history
- Room/location field and **editing** for events
- Real photo attach for book pages and the chat (stored in IndexedDB)
- Real voice recording in the journal (MediaRecorder) with playback
- Old `dayz_gemini_key_v1` key removed; no third-party AI calls
- PWA manifest + service worker; Rubik / Varela Round fonts loaded
- Settings switches move the correct way in RTL

## Extras added

- Exam countdown on the home screen, and "help me study" from an exam
- Weekly progress bar for tasks, "overdue" tag, clear completed tasks
- Weekly repeating events (for the class timetable)
- Mood-of-the-week strip in the journal
- Focus (Pomodoro) timer with minutes studied today
- Feminine / masculine wording setting
- Backup to a file and restore from it
- Local reminders for exams, homework and the daily mood (while the app is open)
