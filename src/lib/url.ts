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
