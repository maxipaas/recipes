import { Navigate, Route, Routes } from 'react-router'
import { TabBar } from './components/TabBar'
import { useAuth } from './lib/auth'
import { supabase } from './lib/supabase'
import { Rezeptbuch } from './pages/Rezeptbuch'
import { Einkaufsliste } from './pages/Einkaufsliste'
import { Einlesen } from './pages/Einlesen'
import { Haushalt } from './pages/Haushalt'
import { Login } from './pages/Login'
import { Onboarding } from './pages/Onboarding'
import { Setup } from './pages/Setup'

export function App() {
  const { loading, session, household } = useAuth()

  if (!supabase) return <Setup />
  if (loading) return <div className="splash" aria-busy="true" />
  if (!session) return <Login />
  if (!household) return <Onboarding />

  return (
    <>
      <Routes>
        <Route path="/" element={<Rezeptbuch />} />
        <Route path="/einkaufsliste" element={<Einkaufsliste />} />
        <Route path="/einlesen" element={<Einlesen />} />
        <Route path="/haushalt" element={<Haushalt />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <TabBar />
    </>
  )
}
