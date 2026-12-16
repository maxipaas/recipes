/** Macht aus einer Eingabe eine sichere Webadresse oder null. "tiktok.com/x" → "https://tiktok.com/x". */
export function normalizeSourceUrl(input: string): string | null | undefined {
  const s = input.trim()
  if (!s) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`
  try {
    const u = new URL(withScheme)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return undefined
    if (!u.hostname.includes('.')) return undefined
    return u.toString()
  } catch {
    return undefined
  }
}

/** Kurzer Name für die Anzeige: "tiktok.com" statt der ganzen Adresse. */
export function sourceLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

// Bei diesen Seiten ist alles hinter "?" nur Tracking (wer hat geteilt, von welchem Gerät).
const STRIP_QUERY = /(^|\.)(tiktok\.com|instagram\.com|facebook\.com|pinterest\.[a-z.]+|pin\.it|threads\.net)$/i

/**
 * Findet den ersten Link in eingefügtem Text ("Schau mal https://vm.tiktok.com/ZM123/ …")
 * und gibt ihn als Quelle zurück, sonst null. Die App ruft den Link nie selbst auf,
 * er wird nur gespeichert und ist auf der Rezeptseite antippbar.
 */
export function extractSourceUrl(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s<>"']+|(?<![\w.@-])(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\/[^\s<>"']*/i)
  if (!match) return null
  const raw = match[0].replace(/[.,;:!?)\]]+$/, '')
  const normalized = normalizeSourceUrl(raw)
  if (!normalized) return null
  const u = new URL(normalized)
  u.protocol = 'https:'
  if (STRIP_QUERY.test(u.hostname)) u.search = ''
  u.hash = ''
  return u.toString()
}

/** Name der Plattform für die Anzeige, z. B. "TikTok" oder "Instagram". */
export function sourcePlatform(url: string): string {
  const host = sourceLabel(url)
  if (/(^|\.)tiktok\.com$/.test(host)) return 'TikTok'
  if (/(^|\.)instagram\.com$/.test(host)) return 'Instagram'
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return 'YouTube'
  if (/(^|\.)(pinterest\.[a-z.]+|pin\.it)$/.test(host)) return 'Pinterest'
  return host
}
