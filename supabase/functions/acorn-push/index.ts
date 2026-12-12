// Acorn's notification sender (a Supabase Edge Function).
//
// Every minute, Supabase's scheduler calls this. It finds reminders whose time has arrived
// and sends a push notification to every device where you turned notifications on,
// even when Acorn is closed.
//
// It also sends a test notification when you tap "Send a test" in Acorn.
//
// Secrets it needs (Supabase → Edge Functions → Secrets):
//   ACORN_VAPID_PUBLIC_KEY, ACORN_VAPID_PRIVATE_KEY   from `npx web-push generate-vapid-keys`
//   (named ACORN_ so they don't replace the VAPID keys another app in this project already uses)
//   ACORN_CRON_SECRET                     any long random password, also used in push-schedule.sql
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are already there on their own.

import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:acorn@example.com',
  Deno.env.get('ACORN_VAPID_PUBLIC_KEY')!,
  Deno.env.get('ACORN_VAPID_PRIVATE_KEY')!,
)

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

type Device = { id: string; endpoint: string; p256dh: string; auth: string }

// Sends one notification. A device that has gone away (app removed, notifications turned off)
// is forgotten so it isn't tried again.
async function send(device: Device, payload: Record<string, unknown>) {
  try {
    await webpush.sendNotification(
      { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
      JSON.stringify(payload),
      { TTL: 60 * 60 },
    )
    return true
  } catch (err) {
    const code = (err as { statusCode?: number }).statusCode
    if (code === 404 || code === 410) await admin.from('acorn_push_subs').delete().eq('id', device.id)
    else console.error('push failed', code, (err as Error).message)
    return false
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const body = await req.json().catch(() => ({}))

  // "Send a test" from inside Acorn: only to the signed-in person's own devices.
  if (body?.test) {
    const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
    const { data, error } = await admin.auth.getUser(token)
    if (error || !data.user) return json({ error: 'Please sign in again.' }, 401)
    const { data: devices } = await admin.from('acorn_push_subs').select('id, endpoint, p256dh, auth').eq('user_id', data.user.id)
    let sent = 0
    for (const d of devices ?? []) {
      if (await send(d, { title: 'Acorn 🌰', body: 'Hello! Notifications are working. 🦔', tag: 'acorn-test' })) sent++
    }
    return json({ sent, devices: devices?.length ?? 0 })
  }

  // The every-minute check. Only the scheduler knows the secret.
  if (req.headers.get('x-acorn-secret') !== Deno.env.get('ACORN_CRON_SECRET')) return json({ error: 'Not allowed' }, 401)

  const { data: due, error } = await admin.rpc('acorn_due_reminders')
  if (error) return json({ error: error.message }, 500)

  const done = new Map<string, { item_id: string; due_key: string }>()
  for (const r of due ?? []) {
    await send(
      { id: r.sub_id, endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth },
      { title: "It's time 🦔", body: r.title, tag: `acorn-${r.item_id}`, url: '/' },
    )
    done.set(`${r.item_id} ${r.due_key}`, { item_id: r.item_id, due_key: r.due_key })
  }
  if (done.size) await admin.from('acorn_sent').upsert([...done.values()])

  // Tidy up: forget sent records older than 30 days.
  await admin.from('acorn_sent').delete().lt('sent_at', new Date(Date.now() - 30 * 86400000).toISOString())

  return json({ sent: due?.length ?? 0 })
})
