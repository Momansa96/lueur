/**
 * Ce que l'appareil retient du cercle.
 *
 * Le test qui compte est celui de la date qui ne recule pas : deux ecrans peuvent
 * lire en parallele, et le plus lent ecraserait sinon ce que le plus rapide a deja
 * marque comme vu - la personne reapprendrait une reponse deja lue a chaque
 * ouverture.
 */

import { describe, expect, it } from 'vitest'
import {
  DEFAULT_NOTICE,
  markResponsesSeen,
  markShared,
  readCircleNotice,
  writeCircleNotice,
} from '../circle-notice'

function freshDatabase() {
  return { name: `test-notice-${crypto.randomUUID()}` }
}

describe('memoire du cercle', () => {
  it('part de rien : aucun appel reseau pour qui n a jamais partage', async () => {
    expect(await readCircleNotice(freshDatabase())).toEqual(DEFAULT_NOTICE)
  })

  it('retient un partage sans toucher a ce qui a ete vu', async () => {
    const options = freshDatabase()
    await writeCircleNotice({ shared: false, lastSeen: '2026-08-20T10:00:00.000Z' }, options)
    await markShared(options)
    expect(await readCircleNotice(options)).toEqual({
      shared: true,
      lastSeen: '2026-08-20T10:00:00.000Z',
    })
  })

  it('ne fait jamais reculer la date de ce qui a ete vu', async () => {
    const options = freshDatabase()
    await markResponsesSeen('2026-08-20T12:00:00.000Z', options)
    await markResponsesSeen('2026-08-20T09:00:00.000Z', options)
    expect((await readCircleNotice(options)).lastSeen).toBe('2026-08-20T12:00:00.000Z')
  })

  it('avance quand la reponse est plus recente', async () => {
    const options = freshDatabase()
    await markResponsesSeen('2026-08-20T09:00:00.000Z', options)
    await markResponsesSeen('2026-08-20T12:00:00.000Z', options)
    expect((await readCircleNotice(options)).lastSeen).toBe('2026-08-20T12:00:00.000Z')
  })

  it('traite une valeur illisible comme « rien vu »', async () => {
    // Au pire la personne reapprend une reponse. Une valeur acceptee au hasard
    // pourrait au contraire masquer definitivement les suivantes.
    const options = freshDatabase()
    await writeCircleNotice({ shared: true, lastSeen: 42 as unknown as string }, options)
    expect(await readCircleNotice(options)).toEqual({ shared: true, lastSeen: null })
  })
})
