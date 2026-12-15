import { describe, expect, it } from 'vitest'
import { normalizeSourceUrl, sourceLabel } from './url'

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
