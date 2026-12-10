import { useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!email || !password) return setMessage('Enter your email and password.')
    setBusy(true)
    setMessage('')
    const { error } =
      mode === 'signin' ? await supabase.auth.signInWithPassword({ email, password }) : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (error) return setMessage(error.message)
    if (mode === 'signup') setMessage('Account made. If Supabase asks you to confirm your email, check your inbox, then sign in.')
  }

  return (
    <div className="login">
      <img src="/hedgehog/waving.webp" alt="" className="login-art" />
      <h1>Acorn</h1>
      <p className="muted">Little things, carried gently.</p>
      <form onSubmit={submit} className="stack">
        <input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
        />
        <button className="btn-primary big" disabled={busy}>
          {busy ? 'One moment…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
      </form>
      {message && <p className="muted center">{message}</p>}
      <button className="link-btn" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
        {mode === 'signin' ? 'First time? Create an account' : 'Have an account? Sign in'}
      </button>
    </div>
  )
}
