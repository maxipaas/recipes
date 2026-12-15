import { NavLink } from 'react-router'
import { BookIcon, ListIcon, ScanIcon } from './icons'

const tabs = [
  { to: '/', label: 'Rezeptbuch', Icon: BookIcon, end: true },
  { to: '/einkaufsliste', label: 'Einkaufsliste', Icon: ListIcon, end: false },
  { to: '/einlesen', label: 'Einlesen', Icon: ScanIcon, end: false },
]

export function TabBar() {
  return (
    <nav className="tabbar glass-strong" aria-label="Hauptnavigation">
      {tabs.map(({ to, label, Icon, end }) => (
        <NavLink key={to} to={to} end={end} className="tab">
          <Icon />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
