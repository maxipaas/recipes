import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { TabBar } from './components/TabBar'
import { useAuth } from './lib/auth'
import { supabase } from './lib/supabase'
import { Rezeptbuch } from './pages/Rezeptbuch'
import { Einkaufsliste } from './pages/Einkaufsliste'
import { Listen } from './pages/Listen'
import { Einlesen } from './pages/Einlesen'
import { Haushalt } from './pages/Haushalt'
import { Login } from './pages/Login'
import { Onboarding } from './pages/Onboarding'
import { RecipeDetail } from './pages/RecipeDetail'
import { RecipeForm } from './pages/RecipeForm'
import { RecipesProvider } from './lib/recipes'
import { ShoppingProvider } from './lib/shopping'
import { Setup } from './pages/Setup'

export function App() {
  const { loading, user, household } = useAuth()
  const { pathname } = useLocation()
  const navType = useNavigationType()

  // Neue Seiten oben anfangen; beim Zurück-Gehen nicht springen.
  useEffect(() => {
    if (navType !== 'POP') window.scrollTo(0, 0)
  }, [pathname, navType])

  if (!supabase) return <Setup />
  if (loading) return <div className="splash" aria-busy="true" />
  if (!user) return <Login />
  if (!household) return <Onboarding />

  return (
    <RecipesProvider>
    <ShoppingProvider>
      <Routes>
        <Route path="/" element={<Rezeptbuch />} />
        <Route path="/einkaufsliste" element={<Einkaufsliste />} />
        <Route path="/einkaufsliste/listen" element={<Listen />} />
        <Route path="/einkaufsliste/:id" element={<Einkaufsliste />} />
        <Route path="/einlesen" element={<Einlesen />} />
        <Route path="/haushalt" element={<Haushalt />} />
        <Route path="/rezept/neu" element={<RecipeForm />} />
        <Route path="/rezept/:id" element={<RecipeDetail />} />
        <Route path="/rezept/:id/bearbeiten" element={<RecipeForm />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {/* Rezeptseiten haben eigene Knöpfe, wie im Design ohne Tab-Leiste. */}
      {!pathname.startsWith('/rezept/') && <TabBar />}
    </ShoppingProvider>
    </RecipesProvider>
  )
}
