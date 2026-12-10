import { useEffect, useState } from 'react'
import { supabase, hasSupabase } from './lib/supabase'
import { StoreProvider, useStore } from './lib/store'
import Login from './screens/Login'
import Home from './screens/Home'

export default function App() {
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(hasSupabase)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setChecking(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (checking) return <Loading />
  if (hasSupabase && !session) return <Login />

  return (
    <StoreProvider session={session}>
      <Shell />
    </StoreProvider>
  )
}

function Shell() {
  const { loading } = useStore()
  return loading ? <Loading /> : <Home />
}

function Loading() {
  return (
    <div className="loading">
      <img src="/hedgehog/sleepy.webp" alt="" />
      <p>Just a moment…</p>
    </div>
  )
}
