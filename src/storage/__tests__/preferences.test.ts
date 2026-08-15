import { describe, expect, it } from 'vitest'
import { readPreference, writePreference } from '../preferences'

/*
 * Livrable verifiable du jalon 0 : une valeur ecrite se relit apres redemarrage.
 *
 * Chaque appel de la couche de stockage ouvre et referme la base : relire apres
 * `writePreference` passe donc par une reouverture complete, ce qui est exactement
 * ce que fait un redemarrage de l'application. Le test n'a pas besoin de simuler
 * autre chose.
 */

describe('preferences locales', () => {
  it('relit une valeur ecrite, apres reouverture de la base', async () => {
    const name = `test-preferences-${crypto.randomUUID()}`
    const stamp = '2026-08-15T21:30:00.000Z'

    await writePreference('last-opened', stamp, { name })

    expect(await readPreference<string>('last-opened', { name })).toBe(stamp)
  })

  it("distingue une preference jamais ecrite d'une preference videe", async () => {
    const name = `test-preferences-${crypto.randomUUID()}`

    expect(await readPreference('never-written', { name })).toBeUndefined()

    await writePreference('emptied', '', { name })
    expect(await readPreference('emptied', { name })).toBe('')
  })

  it('remplace la valeur precedente au lieu de la dupliquer', async () => {
    const name = `test-preferences-${crypto.randomUUID()}`

    await writePreference('last-opened', 'premiere', { name })
    await writePreference('last-opened', 'seconde', { name })

    expect(await readPreference<string>('last-opened', { name })).toBe('seconde')
  })
})
