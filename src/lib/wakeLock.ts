import { useEffect } from 'react'

/**
 * Hält den Bildschirm an, solange die Seite offen und sichtbar ist (beim Kochen).
 * iOS gibt die Sperre frei, wenn die App in den Hintergrund geht; beim Zurückkommen holen wir sie neu.
 * Geräte ohne Unterstützung ignorieren das einfach.
 */
export function useKeepScreenOn(active = true) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let stopped = false
    const request = async () => {
      if (stopped || document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (stopped) void lock.release()
      } catch {
        // z. B. Energiesparmodus: dann eben nicht.
      }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void request() }
    void request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release().catch(() => {})
    }
  }, [active])
}
