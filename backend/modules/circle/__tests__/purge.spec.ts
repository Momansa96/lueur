// @vitest-environment node
/**
 * La purge a 90 jours, contre un vrai Postgres.
 *
 * Ce qui compte ici n'est pas ce qu'elle supprime mais ce qu'elle epargne : un
 * compte, un journal, et la trace des signaux. Une purge trop large ne se
 * remarque qu'apres coup, et rien ne la rattrape.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Pool } from 'pg'
import { migrate } from '../../../data/migrate.js'
import { TEST_DATABASE_URL, resetSchema, testPool } from '../../../test-support/schema.js'
import { purgeSharedContent } from '../purge.js'

const SCHEMA = 'test_purge'
const suite = TEST_DATABASE_URL === undefined ? describe.skip : describe

suite('purge du contenu partage', () => {
  let pool: Pool

  beforeAll(async () => {
    pool = testPool(SCHEMA)
    await resetSchema(pool, SCHEMA)
    await migrate(pool)
  })

  afterAll(async () => {
    await pool.end()
  })

  const compte = async (prefixe: string): Promise<string> => {
    const cree = await pool.query<{ id: string }>(
      'insert into accounts (recovery_prefix, recovery_hash) values ($1, $2) returning id',
      [prefixe, 'x']
    )
    return cree.rows[0]?.id as string
  }

  const entree = async (authorId: string, jours: number, jour: string): Promise<string> => {
    const posee = await pool.query<{ id: string }>(
      `insert into journal_entries (author_id, body, tags, shared_day, status, shared_at)
       values ($1, 'contenu partage', array['isolement'], $2, 'publie',
               now() - make_interval(days => $3::int))
       returning id`,
      [authorId, jour, jours]
    )
    return posee.rows[0]?.id as string
  }

  it('supprime ce qui a passe 90 jours, et rien de plus recent', async () => {
    const auteur = await compte('purge001')
    const vieille = await entree(auteur, 91, '2026-01-01')
    const recente = await entree(auteur, 89, '2026-02-01')

    const rapport = await purgeSharedContent(pool)
    expect(rapport.entrees).toBe(1)

    const restantes = await pool.query<{ id: string }>('select id from journal_entries')
    expect(restantes.rows.map((row) => row.id)).toEqual([recente])
    expect(restantes.rows.map((row) => row.id)).not.toContain(vieille)
  })

  it('emporte les reponses de ce qu elle supprime, et compte ce qu elle a fait', async () => {
    const auteur = await compte('purge002')
    const oreille = await compte('purge003')
    const vieille = await entree(auteur, 120, '2025-12-01')
    await pool.query(
      `insert into responses (entry_id, author_id, body, slot, status)
       values ($1, $2, 'je te lis', 1, 'publie')`,
      [vieille, oreille]
    )

    const rapport = await purgeSharedContent(pool)
    expect(rapport).toEqual({ entrees: 1, reponses: 1 })
    const restantes = await pool.query('select 1 from responses where entry_id = $1', [vieille])
    expect(restantes.rowCount).toBe(0)
  })

  it('ne supprime aucun compte', async () => {
    // La purge ne touche que du contenu. Faire disparaitre quelqu un pour cause
    // d'anciennete de ses partages serait un tout autre produit.
    const auteur = await compte('purge004')
    await entree(auteur, 200, '2025-10-01')

    await purgeSharedContent(pool)

    const reste = await pool.query('select 1 from accounts where id = $1', [auteur])
    expect(reste.rowCount).toBe(1)
  })

  it('laisse la trace des signaux derriere elle', async () => {
    // Sans cela, la purge effacerait du compteur ce qui n'a jamais ete relu, et la
    // regle de saturation se calculerait sur une file amputee (D-005).
    const auteur = await compte('purge005')
    const signaleur = await compte('purge006')
    const vieille = await entree(auteur, 100, '2025-11-01')
    await pool.query(
      `insert into crisis_flags (target_kind, target_id, signals)
       values ('entree', $1, array['intention-explicite'])`,
      [vieille]
    )
    await pool.query(
      `insert into reports (reporter_id, target_kind, target_id, reason)
       values ($1, 'entree', $2, 'agressif')`,
      [signaleur, vieille]
    )

    await purgeSharedContent(pool)

    expect(
      (await pool.query('select 1 from crisis_flags where target_id = $1', [vieille])).rowCount
    ).toBe(1)
    expect(
      (await pool.query('select 1 from reports where target_id = $1', [vieille])).rowCount
    ).toBe(1)
  })
})
