import { Link } from 'react-router'
import { Orbs } from '../components/Orbs'
import { useAuth } from '../lib/auth'

export function Einkaufsliste() {
  const { members } = useAuth()
  return (
    <>
      <Orbs variant="einkaufsliste" />
      <main className="page">
        <header className="page-header">
          <h1 className="page-title">Einkaufsliste</h1>
          <Link to="/haushalt" className="btn-pill glass">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 12 0v1" /><path d="M19 8v6M16 11h6" /></svg>
            Teilen
          </Link>
        </header>
        <div className="members-row">
          <div className="avatars">
            {members.map((m) => (
              <span key={m.user_id} className="avatar" title={m.display_name}>{m.display_name.slice(0, 1).toUpperCase()}</span>
            ))}
          </div>
          <span>{members.length > 1 ? 'Gemeinsame Liste · live synchronisiert' : 'Lade jemanden über „Teilen“ ein'}</span>
        </div>
        <section className="empty glass">
          <h2>Die Liste ist leer</h2>
          <p>Zutaten aus Rezepten und eigene Einträge erscheinen hier, für euch beide live.</p>
        </section>
      </main>
    </>
  )
}
