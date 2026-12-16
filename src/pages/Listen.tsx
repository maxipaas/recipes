import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ListIcon, PlusIcon } from '../components/icons'
import { Orbs } from '../components/Orbs'
import { useShopping } from '../lib/shopping'
import { ListSheet } from './Einkaufsliste'

/** Übersicht aller Listen: die feste Einkaufsliste oben, darunter eigene Listen. */
export function Listen() {
  const shop = useShopping()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)

  const openCount = (listId: string) => shop.items.filter((i) => i.list_id === listId && !i.checked).length
  const custom = shop.lists.filter((l) => l.kind === 'custom')

  const row = (to: string, name: string, sub: string, count: number) => (
    <li key={to}>
      <Link to={to} className="lists-row">
        <span className="lists-icon" aria-hidden="true"><ListIcon width={20} height={20} /></span>
        <span className="lists-text">
          <span className="lists-name">{name}</span>
          <span className="lists-sub">{sub}</span>
        </span>
        <span className="lists-count" aria-label={`${count} offen`}>{count}</span>
        <span className="lists-chevron" aria-hidden="true" />
      </Link>
    </li>
  )

  return (
    <>
      <Orbs variant="einkaufsliste" />
      <main className="page page--list">
        <header className="page-header">
          <h1 className="page-title">Listen</h1>
        </header>
        <p className="page-lead">Alle Listen teilt ihr im Haushalt. Zutaten aus Rezepten landen immer auf der Einkaufsliste.</p>

        <ul className="lists glass">
          {shop.lebensmittel && row('/einkaufsliste', 'Einkaufsliste', 'Lebensmittel · Zutaten aus Rezepten', openCount(shop.lebensmittel.id))}
        </ul>

        <h2 className="section-label">Eigene Listen</h2>
        {custom.length > 0 ? (
          <ul className="lists glass">
            {custom.map((l) => row(`/einkaufsliste/${l.id}`, l.name, 'von Hand', openCount(l.id)))}
          </ul>
        ) : (
          <p className="hint lists-empty">Noch keine. Zum Beispiel eine für die Drogerie.</p>
        )}

        <button className="btn-pill glass lists-new" onClick={() => setCreating(true)}>
          <PlusIcon width={18} height={18} /> Neue Liste
        </button>
      </main>

      {creating && (
        <ListSheet
          list={null}
          onClose={() => setCreating(false)}
          onCreated={(id) => navigate(`/einkaufsliste/${id}`)}
          onDeleted={() => {}}
        />
      )}
    </>
  )
}
