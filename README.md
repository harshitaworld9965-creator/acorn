# Acorn 🌰

A gentle to-do app with a little hedgehog. Tasks, reminders and brain-dump thoughts all in one place, sorted by how urgent they are:

- 🔥 **Now:** needs doing today
- 🌤 **Soon:** this week
- 🌙 **Someday:** no rush, folded away until you look

Every task can have optional **notes** underneath: plain text, • bullets or 1. numbered steps (Enter keeps the list going, Enter on an empty item ends it). Long notes fold away behind "Show more".

Every task can also have, all optional and hidden behind **"+ Priority, deadline, repeat…"**:

- **Priority:** High (red dot), Medium (amber dot) or Low. Higher priority sorts to the top.
- **Status:** To do, In progress or Waiting. Waiting tasks look a little faded.
- **Deadline:** separate from the reminder date. It turns amber when it's close, red on the day, and solid red once it's overdue. A deadline of today or earlier moves the task into Now.
- **Repeat:** daily, weekdays, chosen days of the week, monthly on a date, or every few days. Tick it and the next one appears with its next date. Undo in "done today" takes the next one away again.
- **Category:** Work, Home or your own (tap **+ New**).

Adding a date and time is optional. Anything dated today (or earlier) shows up in **Now** and in **Reminders today**, where 📅 adds it to Google Calendar so your phone can remind you.

## Run it

```bash
npm install
npm run dev
```

It works without Supabase too (saves only on that device).

## Supabase (to sync across Atlas and Nova)

You can use the **same Supabase project** as Lumi & Mimi and Nest, since the table name is different.

1. Supabase → SQL Editor → paste everything from `supabase/schema.sql` → Run. (Run it again after updates; it only adds what's missing.)
2. Copy `.env.example` to `.env` and fill in the same URL and anon key you used for Nest.
3. In Vercel, add the same two values under Settings → Environment Variables.

You can sign in with the same email and password as Nest.

## Push notifications (arrive even when Acorn is closed)

Supabase checks every minute for tasks whose time has arrived and sends a notification to every device where you tapped **🔔 Notify me on this device** (in the Reminders card).

1. Make the keys, in a terminal in this folder: `npx web-push generate-vapid-keys`
2. Put the **public** key in `.env` as `VITE_VAPID_PUBLIC_KEY`, and in Vercel too.
3. Supabase → Edge Functions → **Deploy a new function** → Via Editor. Name it `acorn-push`, paste `supabase/functions/acorn-push/index.ts`, turn **off** "Verify JWT", and deploy.
4. Supabase → Edge Functions → **Secrets**: add `ACORN_VAPID_PUBLIC_KEY`, `ACORN_VAPID_PRIVATE_KEY` and `ACORN_CRON_SECRET` (any long random password).
5. Open `supabase/push-schedule.sql`, fill in your project ref and the same `ACORN_CRON_SECRET`, and run it in the SQL Editor.

On iPhone or iPad, Acorn has to be added to the Home Screen first. On Android, installing it works best.

## Deploy

Push to GitHub, import in Vercel, add the two environment variables, deploy. Then add the link to Haven in `src/apps.js`.
