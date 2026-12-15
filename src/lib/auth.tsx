import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

export type Household = { id: string; name: string }
export type Member = { user_id: string; display_name: string }
export type AppUser = { id: string; email: string }

type AuthState = {
  loading: boolean
  /** Angemeldeter Nutzer. Offline auch der zuletzt angemeldete, wenn die Anmeldung nicht erneuert werden kann. */
  user: AppUser | null
  /** true, solange die Anmeldung wegen fehlendem Netz nicht bestätigt werden konnte. */
  offline: boolean
  household: Household | null
  members: Member[]
  reloadHousehold: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

type HouseholdCache = { household: Household; members: Member[] }
const cacheKey = (userId: string) => `rezeptbuch.household.${userId}`

function readCache(userId: string): HouseholdCache | null {
  try {
    const raw = localStorage.getItem(cacheKey(userId))
    return raw ? (JSON.parse(raw) as HouseholdCache) : null
  } catch {
    return null
  }
}

function writeCache(userId: string, value: HouseholdCache | null) {
  try {
    if (value) localStorage.setItem(cacheKey(userId), JSON.stringify(value))
    else localStorage.removeItem(cacheKey(userId))
  } catch {
    // Speicher voll oder gesperrt: dann eben ohne Zwischenspeicher.
  }
}

const LAST_USER_KEY = 'rezeptbuch.lastUser'

function readLastUser(): AppUser | null {
  try {
    const raw = localStorage.getItem(LAST_USER_KEY)
    return raw ? (JSON.parse(raw) as AppUser) : null
  } catch {
    return null
  }
}

function writeLastUser(user: AppUser | null) {
  try {
    if (user) localStorage.setItem(LAST_USER_KEY, JSON.stringify(user))
    else localStorage.removeItem(LAST_USER_KEY)
  } catch {
    // ignorieren
  }
}

const toUser = (s: Session): AppUser => ({ id: s.user.id, email: s.user.email ?? '' })

export function AuthProvider({ children }: { children: ReactNode }) {
  // Sofort mit dem zuletzt angemeldeten Nutzer starten. Die Anmeldung wird im
  // Hintergrund geprüft: ohne Netz kann das bis zu 30 Sekunden dauern.
  const [user, setUser] = useState<AppUser | null>(() => (supabase ? readLastUser() : null))
  const [offline, setOffline] = useState(false)
  const [household, setHousehold] = useState<Household | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [sessionLoaded, setSessionLoaded] = useState(() => !!user)
  const [householdLoaded, setHouseholdLoaded] = useState(false)

  // Nur setzen, wenn sich wirklich etwas ändert, sonst laden alle Daten neu.
  const applyUser = useCallback((next: AppUser | null) => {
    setUser((prev) => (prev?.id === next?.id && prev?.email === next?.email ? prev : next))
  }, [])

  const loadSession = useCallback(async () => {
    if (!supabase) return
    const { data, error } = await supabase.auth.getSession()
    if (data.session) {
      const u = toUser(data.session)
      writeLastUser(u)
      applyUser(u)
      setOffline(false)
    } else if (error && (isAuthRetryableFetchError(error) || !navigator.onLine)) {
      // Die Anmeldung ist abgelaufen und kann ohne Netz nicht erneuert werden.
      // Die Daten dafür liegen noch auf dem Gerät: mit dem letzten Nutzer weitermachen.
      const last = readLastUser()
      applyUser(last)
      setOffline(!!last)
    } else {
      applyUser(null)
      setOffline(false)
    }
    setSessionLoaded(true)
  }, [applyUser])

  useEffect(() => {
    if (!supabase) return
    loadSession()
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      // Hier keine weiteren Supabase-Aufrufe (sonst Deadlock in supabase-js).
      if (s) {
        const u = toUser(s)
        writeLastUser(u)
        applyUser(u)
        setOffline(false)
      } else if (event === 'SIGNED_OUT') {
        writeLastUser(null)
        applyUser(null)
        setOffline(false)
      }
    })
    window.addEventListener('online', loadSession)
    return () => {
      data.subscription.unsubscribe()
      window.removeEventListener('online', loadSession)
    }
  }, [loadSession, applyUser])

  const userId = user?.id

  const reloadHousehold = useCallback(async () => {
    if (!supabase || !userId) {
      setHousehold(null)
      setMembers([])
      setHouseholdLoaded(true)
      return
    }
    // RLS liefert nur den eigenen Haushalt und dessen Mitglieder.
    const [h, m] = await Promise.all([
      supabase.from('household').select('id, name').maybeSingle(),
      supabase.from('household_member').select('user_id, display_name').order('joined_at'),
    ])
    if (h.error || m.error) {
      // Offline oder Serverfehler: beim zuletzt bekannten Stand bleiben,
      // sonst würde die App „Willkommen“ statt der Reiter zeigen.
      const cached = readCache(userId)
      if (cached) {
        setHousehold(cached.household)
        setMembers(cached.members)
      }
      setHouseholdLoaded(true)
      return
    }
    setHousehold(h.data ?? null)
    setMembers(m.data ?? [])
    writeCache(userId, h.data ? { household: h.data, members: m.data ?? [] } : null)
    setHouseholdLoaded(true)
  }, [userId])

  useEffect(() => {
    // Mit gespeichertem Stand sofort starten, im Hintergrund auffrischen.
    const cached = userId ? readCache(userId) : null
    if (cached) {
      setHousehold(cached.household)
      setMembers(cached.members)
    }
    setHouseholdLoaded(!!cached)
    reloadHousehold()
    window.addEventListener('online', reloadHousehold)
    return () => window.removeEventListener('online', reloadHousehold)
  }, [userId, reloadHousehold])

  const signOut = useCallback(async () => {
    if (userId) writeCache(userId, null)
    writeLastUser(null)
    applyUser(null)
    await supabase?.auth.signOut()
  }, [userId, applyUser])

  const loading = !!supabase && (!sessionLoaded || (!!userId && !householdLoaded))

  return (
    <AuthContext.Provider value={{ loading, user, offline, household, members, reloadHousehold, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth außerhalb von AuthProvider')
  return ctx
}

/** Holt den Einladungs-Token aus einem eingefügten Link oder Code. */
export function parseInviteToken(input: string): string | null {
  const m = input.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
  return m ? m[0].toLowerCase() : null
}

/** Supabase-Fehlertext für Menschen. Fehler aus unseren SQL-Funktionen sind schon deutsch. */
export function errorText(e: { message?: string } | null | undefined): string {
  const msg = e?.message ?? ''
  if (/rate limit|too many/i.test(msg)) return 'Zu viele Versuche. Warte kurz und probier es nochmal.'
  if (/expired|invalid/i.test(msg) && /otp|token/i.test(msg)) return 'Der Code stimmt nicht oder ist abgelaufen.'
  if (/fetch|network/i.test(msg)) return 'Keine Verbindung. Bist du online?'
  return msg || 'Etwas ist schiefgelaufen.'
}
