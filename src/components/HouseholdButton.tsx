import { Link } from 'react-router'
import { useAuth } from '../lib/auth'

/** Profil-Kreise oben rechts: führt zur Haushalt-Seite (Mitglieder, Einladen, Abmelden). */
export function HouseholdButton() {
  const { members } = useAuth()
  const label = members.length > 1 ? 'Haushalt: Mitglieder und Teilen' : 'Haushalt: jemanden einladen'
  return (
    <Link to="/haushalt" className="household-btn glass" aria-label={label}>
      <span className="avatars" aria-hidden="true">
        {members.slice(0, 3).map((m) => (
          <span key={m.user_id} className="avatar">{m.display_name.slice(0, 1).toUpperCase()}</span>
        ))}
      </span>
      {members.length < 2 && (
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
      )}
    </Link>
  )
}
