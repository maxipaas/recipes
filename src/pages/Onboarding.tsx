import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Orbs } from '../components/Orbs'
import { supabase } from '../lib/supabase'
import { errorText, parseInviteToken, useAuth } from '../lib/auth'

/** Nach dem ersten Login: Haushalt anlegen oder per Einladung beitreten. */
export function Onboarding() {
  const { reloadHousehold, signOut, session } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'join' | 'create'>(location.pathname.startsWith('/einladung') ? 'join' : 'create')
  const [name, setName] = useState('')
  const [householdName, setHouseholdName] = useState('Zuhause')
  const [invite, setInvite] = useState(() => parseInviteToken(location.pathname) ?? '')
  const [inviteFor, setInviteFor] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const token = parseInviteToken(invite)

  // Zeigt an, zu welchem Haushalt die Einladung gehört.
  useEffect(() => {
    setInviteFor(null)
    if (!supabase || !token) return
    supabase.rpc('invite_info', { p_token: token }).then(({ data }) => {
      const row = data?.[0] as { household_name: string; valid: boolean } | undefined
      setInviteFor(row ? (row.valid ? row.household_name : 'ungültig') : 'ungültig')
    })
  }, [token])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError(null)
    const { error } = mode === 'create'
      ? await supabase.rpc('create_household', { p_name: householdName, p_display_name: name })
      : await supabase.rpc('accept_invite', { p_token: token, p_display_name: name })
    setBusy(false)
    if (error) return setError(errorText(error))
    await reloadHousehold()
    navigate('/', { replace: true })
  }

  return (
    <>
      <Orbs variant="einkaufsliste" />
      <main className="page page--centered">
        <h1 className="page-title">Willkommen</h1>
        <div className="segmented glass" role="tablist" aria-label="Haushalt">
          <button role="tab" aria-selected={mode === 'create'} onClick={() => setMode('create')}>Neuer Haushalt</button>
          <button role="tab" aria-selected={mode === 'join'} onClick={() => setMode('join')}>Einladung</button>
        </div>
        <form className="card glass stack" onSubmit={submit}>
          <label className="field-label" htmlFor="name">Dein Name in der App</label>
          <input id="name" className="field glass" required maxLength={30} autoComplete="given-name"
            value={name} onChange={(e) => setName(e.target.value)} />

          {mode === 'create' ? (
            <>
              <label className="field-label" htmlFor="hh">Name des Haushalts</label>
              <input id="hh" className="field glass" required maxLength={60}
                value={householdName} onChange={(e) => setHouseholdName(e.target.value)} />
              <p className="hint">Danach kannst du über „Teilen“ auf der Einkaufsliste jemanden einladen.</p>
            </>
          ) : (
            <>
              <label className="field-label" htmlFor="invite">Einladungslink oder Code</label>
              <input id="invite" className="field glass" required autoCapitalize="off" autoCorrect="off"
                value={invite} onChange={(e) => setInvite(e.target.value)} />
              {invite && !token && <p className="hint">Das sieht nicht nach einem Einladungscode aus.</p>}
              {inviteFor === 'ungültig' && <p className="error">Diese Einladung ist ungültig oder abgelaufen.</p>}
              {inviteFor && inviteFor !== 'ungültig' && <p className="hint">Du trittst <b>{inviteFor}</b> bei.</p>}
            </>
          )}

          <button className="btn-primary" disabled={busy || (mode === 'join' && !token)}>
            {busy ? 'Moment …' : mode === 'create' ? 'Haushalt anlegen' : 'Beitreten'}
          </button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
        <p className="hint">Angemeldet als {session?.user.email}. <button className="link" onClick={signOut}>Abmelden</button></p>
      </main>
    </>
  )
}
