import { supabase } from './supabase'

// Real push notifications: they arrive even when Acorn is closed.
// This file turns them on or off for this device. The sending happens in Supabase
// (supabase/functions/acorn-push), which checks every minute for reminders that are due.

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY

export const pushReady = Boolean(VAPID && supabase)
export const pushSupported =
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

// iPhones and iPads only allow push once Acorn is added to the Home Screen.
export const needsHomeScreen =
  typeof navigator !== 'undefined' &&
  /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) &&
  'ontouchend' in document &&
  !('PushManager' in window)

function keyToBytes(base64) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
}

const worker = () => navigator.serviceWorker.register('/sw.js')

export async function currentSubscription() {
  if (!pushSupported) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return reg ? reg.pushManager.getSubscription() : null
}

// Saves (or refreshes) this device in Supabase, with its time zone so reminders arrive on your time.
async function remember(sub) {
  const { endpoint, keys } = sub.toJSON()
  const { error } = await supabase.from('acorn_push_subs').upsert(
    { endpoint, p256dh: keys.p256dh, auth: keys.auth, time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata' },
    { onConflict: 'endpoint' }
  )
  if (error) throw error
}

export async function turnOn() {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error(permission === 'denied' ? 'blocked' : 'not-now')
  const reg = await worker()
  await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(VAPID) }))
  await remember(sub)
}

export async function turnOff() {
  const sub = await currentSubscription()
  if (!sub) return
  await supabase.from('acorn_push_subs').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}

// Called when Acorn opens, so the saved device stays up to date (e.g. after travelling).
export async function refresh() {
  const sub = await currentSubscription()
  if (sub) await remember(sub).catch(() => {})
  return Boolean(sub)
}

export async function sendTest() {
  const { data, error } = await supabase.functions.invoke('acorn-push', { body: { test: true } })
  if (error) throw error
  return data
}
