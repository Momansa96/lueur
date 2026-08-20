// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseSharedDay } from '../shared-day.js'

const MAINTENANT = new Date('2026-08-20T12:00:00Z')

describe('le jour de partage declare par le client', () => {
  it('accepte le jour du serveur et ses deux voisins', () => {
    // UTC-12 a UTC+14 : un jour local reel ne s'ecarte jamais de plus d'un jour.
    expect(parseSharedDay('2026-08-19', MAINTENANT)).toBe('2026-08-19')
    expect(parseSharedDay('2026-08-20', MAINTENANT)).toBe('2026-08-20')
    expect(parseSharedDay('2026-08-21', MAINTENANT)).toBe('2026-08-21')
  })

  it('refuse une date lointaine, qui donnerait un partage sans limite', () => {
    expect(parseSharedDay('2027-01-01', MAINTENANT)).toBeNull()
    expect(parseSharedDay('2026-08-22', MAINTENANT)).toBeNull()
    expect(parseSharedDay('2026-08-18', MAINTENANT)).toBeNull()
  })

  it('refuse un jour qui n existe pas au calendrier', () => {
    // Le motif seul laisse passer le 30 fevrier.
    expect(parseSharedDay('2026-02-30', new Date('2026-02-28T12:00:00Z'))).toBeNull()
  })

  it('refuse ce qui n est pas un jour', () => {
    expect(parseSharedDay(undefined, MAINTENANT)).toBeNull()
    expect(parseSharedDay(20260820, MAINTENANT)).toBeNull()
    expect(parseSharedDay('20 aout 2026', MAINTENANT)).toBeNull()
  })
})
