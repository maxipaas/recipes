import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Orbs } from '../components/Orbs'
import { CategoryManager } from '../components/CategoryManager'
import { supabase } from '../lib/supabase'
import { errorText, useAuth } from '../lib/auth'

export function Haushalt() {
  const { household, members, user, offline, signOut } = useAuth()
  const navigate = useNavigate()
  // Zurück dorthin, wo man herkam; beim direkten Öffnen ins Rezeptbuch.
  const back = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/'))
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function invite() {
    if (!supabase || !household) return
    if (offline) return setError('Ohne Internet kann keine Einladung erstellt werden.')
    setBusy(true)
    setError(null)
    setStatus(null)
    const { data, error } = await supabase
      .from('household_invite')
      .insert({ household_id: household.id, created_by: user!.id })
      .select('token')
      .single()
    setBusy(false)
    if (error) return setError(errorText(error))

    const url = `${location.origin}/einladung/${data.token}`
    const text = `Komm in unser Rezeptbuch „${household.name}“. Link öffnen, oder in der App unter „Einladung“ diesen Code einfügen: ${data.token}`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Einladung zum Rezeptbuch', text, url })
        setStatus('Einladung geteilt. Sie gilt 7 Tage und nur einmal.')
      } else {
        await navigator.clipboard.writeText(`${text}\n${url}`)
        setStatus('Einladung kopiert. Sie gilt 7 Tage und nur einmal.')
      }
    } catch {
      // Teilen abgebrochen: Link trotzdem anzeigen.
      setStatus(url)
    }
  }

  return (
    <>
      <Orbs variant="einkaufsliste" />
      <main className="page">
        <header className="page-header">
          <h1 className="page-title">{household?.name ?? 'Haushalt'}</h1>
          <button className="btn-ghost" onClick={back}>Fertig</button>
        </header>

        <p className="page-lead">Alles ist für alle Mitglieder gleich: Rezeptbuch, Favoriten und Einkaufslisten.</p>

        <h2 className="section-label">Mitglieder</h2>
        <ul className="card glass list">
          {members.map((m) => (
            <li key={m.user_id}>
              <span className="avatar" aria-hidden="true">{m.display_name.slice(0, 1).toUpperCase()}</span>
              {m.display_name}
              {m.user_id === user?.id && <span className="hint"> (du)</span>}
            </li>
          ))}
        </ul>

        <div className="stack" style={{ marginTop: 16 }}>
          <button className="btn-primary" onClick={invite} disabled={busy}>
            {busy ? 'Moment …' : 'Jemanden einladen'}
          </button>
          {status && <p className="hint" role="status" style={{ wordBreak: 'break-all' }}>{status}</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>

        <h2 className="section-label">Kategorien</h2>
        <CategoryManager />

        <h2 className="section-label">Konto</h2>
        <div className="card glass stack">
          <p className="hint" style={{ margin: 0 }}>Angemeldet als {user?.email}</p>
          <button className="btn-ghost" onClick={signOut}>Abmelden</button>
        </div>
      </main>
    </>
  )
}
