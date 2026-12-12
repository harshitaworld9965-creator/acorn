-- Acorn: run this ONCE in Supabase → SQL Editor, after the acorn-push function is deployed.
-- It asks Supabase to run the notification sender every minute.
--
-- Before running, replace the two things in CAPITALS below:
--   YOUR-PROJECT-REF   the part before .supabase.co in your Supabase URL
--   YOUR-CRON-SECRET   the same ACORN_CRON_SECRET you saved in the function's secrets

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- If this was set up before, remove the old schedule first (ignore the error if there isn't one).
select cron.unschedule('acorn-push') where exists (select 1 from cron.job where jobname = 'acorn-push');

select cron.schedule(
  'acorn-push',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/acorn-push',
    headers := '{"Content-Type": "application/json", "x-acorn-secret": "YOUR-CRON-SECRET"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);

-- To check it's running: select * from cron.job_run_details order by start_time desc limit 5;
-- To stop it:            select cron.unschedule('acorn-push');
