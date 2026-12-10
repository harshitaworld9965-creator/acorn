# Acorn 🌰

A gentle to-do app with a little hedgehog. Tasks, reminders and brain-dump thoughts all in one place, sorted by how urgent they are:

- 🔥 **Now:** needs doing today
- 🌤 **Soon:** this week
- 🌙 **Someday:** no rush, folded away until you look

Every task can have optional **notes** underneath: plain text, • bullets or 1. numbered steps (Enter keeps the list going, Enter on an empty item ends it). Long notes fold away behind "Show more".

Adding a date and time is optional. Anything dated today (or earlier) shows up in **Now** and in **Reminders today**, where 📅 adds it to Google Calendar so your phone can remind you.

## Run it

```bash
npm install
npm run dev
```

It works without Supabase too (saves only on that device).

## Supabase (to sync across Atlas and Nova)

You can use the **same Supabase project** as Lumi & Mimi and Nest, since the table name is different.

1. Supabase → SQL Editor → paste everything from `supabase/schema.sql` → Run.
2. Copy `.env.example` to `.env` and fill in the same URL and anon key you used for Nest.
3. In Vercel, add the same two values under Settings → Environment Variables.

You can sign in with the same email and password as Nest.

## Deploy

Push to GitHub, import in Vercel, add the two environment variables, deploy. Then add the link to Haven in `src/apps.js`.
