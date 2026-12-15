import { Orbs } from '../components/Orbs'

/** Wird gezeigt, solange keine Supabase-Zugangsdaten in .env stehen. */
export function Setup() {
  return (
    <>
      <Orbs variant="einlesen" />
      <main className="page page--centered">
        <h1 className="page-title">Fast startklar</h1>
        <div className="card glass stack">
          <p className="page-lead">Es fehlt die Verbindung zu Supabase.</p>
          <p className="hint">Kopiere <code>.env.example</code> nach <code>.env</code>, trag die Projekt-URL und den anon-Schlüssel ein und starte die App neu.</p>
        </div>
      </main>
    </>
  )
}
