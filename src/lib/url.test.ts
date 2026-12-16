import { describe, expect, it } from 'vitest'
import { extractSourceUrl, normalizeSourceUrl, sourceLabel, sourcePlatform } from './url'

describe('normalizeSourceUrl', () => {
  it.each([
    ['', null],
    ['https://www.tiktok.com/@x/video/1', 'https://www.tiktok.com/@x/video/1'],
    ['tiktok.com/@x/video/1', 'https://tiktok.com/@x/video/1'],
    ['vm.tiktok.com/ZMabc/', 'https://vm.tiktok.com/ZMabc/'],
    ['http://example.org', 'http://example.org/'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeSourceUrl(input)).toBe(expected)
  })

  it.each(['javascript:alert(1)', 'data:text/html,hi', 'ftp://x.org', 'kein link'])('%s wird abgelehnt', (input) => {
    expect(normalizeSourceUrl(input)).toBeUndefined()
  })
})

it('zeigt nur den Seitennamen', () => {
  expect(sourceLabel('https://www.tiktok.com/@x/video/1')).toBe('tiktok.com')
})

describe('extractSourceUrl', () => {
  it('entfernt bei TikTok und Instagram das Tracking', () => {
    expect(extractSourceUrl('https://www.tiktok.com/@koch.max/video/7312345678901234567?is_from_webapp=1&sender_device=pc'))
      .toBe('https://www.tiktok.com/@koch.max/video/7312345678901234567')
    expect(extractSourceUrl('https://www.instagram.com/reel/C1a2B3c4D5e/?igsh=MWx0eHZ1bnB4')).toBe('https://www.instagram.com/reel/C1a2B3c4D5e/')
  })
  it('findet Links mitten im Text und ohne https', () => {
    expect(extractSourceUrl('Schau mal: https://vm.tiktok.com/ZMabc123/ lecker!')).toBe('https://vm.tiktok.com/ZMabc123/')
    expect(extractSourceUrl('tiktok.com/@a_b/video/123')).toBe('https://tiktok.com/@a_b/video/123')
    expect(extractSourceUrl('Rezept hier (https://www.chefkoch.de/rezepte/123/x.html).')).toBe('https://www.chefkoch.de/rezepte/123/x.html')
  })
  it('lässt Parameter bei anderen Seiten stehen', () => {
    expect(extractSourceUrl('https://www.youtube.com/watch?v=abc123')).toBe('https://www.youtube.com/watch?v=abc123')
  })
  it('gibt null ohne Link', () => {
    expect(extractSourceUrl('Rezept im Video')).toBeNull()
    expect(extractSourceUrl('max@example.com')).toBeNull()
    expect(extractSourceUrl('javascript:alert(1)')).toBeNull()
  })
  it('erkennt die Plattform', () => {
    expect(sourcePlatform('https://vm.tiktok.com/ZM1/')).toBe('TikTok')
    expect(sourcePlatform('https://www.instagram.com/p/x/')).toBe('Instagram')
    expect(sourcePlatform('https://www.chefkoch.de/r')).toBe('chefkoch.de')
  })
})
