import { HouseholdButton } from '../components/HouseholdButton'
import { Orbs } from '../components/Orbs'

export function Rezeptbuch() {
  return (
    <>
      <Orbs variant="rezeptbuch" />
      <main className="page">
        <header className="page-header">
          <h1 className="page-title">Rezeptbuch</h1>
          <HouseholdButton />
        </header>
        <section className="empty glass">
          <h2>Noch keine Rezepte</h2>
          <p>Lies ein Rezept über den Reiter Einlesen ein oder lege eins von Hand an.</p>
        </section>
      </main>
    </>
  )
}
