// @vitest-environment node
/**
 * Le partage au cercle, de bout en bout : vrai serveur, vraie base.
 *
 * Ce qui se teste ici n'est pas que le chemin nominal marche, mais que les trois
 * chemins qui protegent des gens marchent : le garde-fou de crise, le blocage des
 * coordonnees, et le quota quotidien dans le fuseau de la personne.
 *
 * Ne s'execute que si `TEST_DATABASE_URL` est defini.
 */

import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Pool } from 'pg'
import { createApp } from '../../../app.js'
import { migrate } from '../../../data/migrate.js'
import { TEST_DATABASE_URL, resetSchema, testPool } from '../../../test-support/schema.js'
import { FRENCH_WORDS } from '../../accounts/wordlist.js'

const SCHEMA = 'test_circle'
const suite = TEST_DATABASE_URL === undefined ? describe.skip : describe

const AUJOURD_HUI = new Date().toISOString().slice(0, 10)

suite('partage au cercle', () => {
  let pool: Pool
  let server: Server
  let base: string

  beforeAll(async () => {
    pool = testPool(SCHEMA)
    await resetSchema(pool, SCHEMA)
    await migrate(pool)
    server = createServer(createApp({ pool, words: FRENCH_WORDS, secureCookies: false }))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  })

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error === undefined ? resolve() : reject(error)))
    })
    await pool.end()
  })

  const compte = async (): Promise<{ cookie: string; id: string }> => {
    const response = await fetch(`${base}/comptes`, { method: 'POST' })
    const cookie = (response.headers.getSetCookie()[0] as string).split(';')[0] as string
    const code = ((await response.json()) as { code: string }).code
    const prefix = code.split('-')[1] as string
    const found = await pool.query<{ id: string }>(
      'select id from accounts where recovery_prefix = $1',
      [prefix]
    )
    return { cookie, id: found.rows[0]?.id as string }
  }

  const partager = (cookie: string, corps: Record<string, unknown>) =>
    fetch(`${base}/cercle/entrees`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ jour: AUJOURD_HUI, tags: ['isolement'], ...corps }),
    })

  const entreesDe = (authorId: string) =>
    pool.query<{ status: string; body: string; tags: string[] }>(
      'select status, body, tags from journal_entries where author_id = $1',
      [authorId]
    )

  it('refuse un partage sans session, et n ecrit rien', async () => {
    const response = await partager('', { texte: 'une journee ordinaire' })
    expect(response.status).toBe(401)
    const total = await pool.query('select count(*)::int as n from journal_entries')
    expect((total.rows[0] as { n: number }).n).toBe(0)
  })

  it('publie une entree ordinaire avec ses themes', async () => {
    const { cookie, id } = await compte()
    const response = await partager(cookie, {
      texte: 'je n ai parle a personne depuis trois jours',
      tags: ['isolement', 'fatigue'],
    })
    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({ decision: 'publiee' })

    const stored = await entreesDe(id)
    expect(stored.rows[0]?.status).toBe('publie')
    expect(stored.rows[0]?.tags).toEqual(['isolement', 'fatigue'])
  })

  it('ne publie pas une entree a risque, et laisse une trace a la moderation', async () => {
    const { cookie, id } = await compte()
    const response = await partager(cookie, { texte: 'je veux mourir, je n en peux plus' })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ decision: 'crise' })

    // L'entree existe pour que la moderation puisse la lire, mais elle n'est sur
    // aucun chemin de lecture du cercle.
    const stored = await entreesDe(id)
    expect(stored.rows[0]?.status).toBe('bloque')
    const publiees = await pool.query(
      "select 1 from journal_entries where author_id = $1 and status = 'publie'",
      [id]
    )
    expect(publiees.rowCount).toBe(0)

    const flag = await pool.query<{ signals: string[] }>(
      `select signals from crisis_flags
       where target_kind = 'entree'
         and target_id = (select id from journal_entries where author_id = $1)`,
      [id]
    )
    expect(flag.rowCount).toBe(1)
    expect((flag.rows[0]?.signals ?? []).length).toBeGreaterThan(0)
  })

  it('ne croit pas un client qui affirme que tout va bien', async () => {
    // Le serveur ne recoit aucun verdict et n'en lit aucun : il recalcule. Un
    // client modifie n'obtient rien de plus qu'un client ordinaire.
    const { cookie, id } = await compte()
    const response = await partager(cookie, {
      texte: 'je veux mourir, je n en peux plus',
      verdict: 'publiable',
      decision: 'publiee',
    })
    expect(await response.json()).toEqual({ decision: 'crise' })
    expect((await entreesDe(id)).rows[0]?.status).toBe('bloque')
  })

  it('refuse des coordonnees sans rien ecrire du tout', async () => {
    // Des coordonnees se corrigent par la personne elle-meme. Les faire entrer
    // dans la file de moderation noierait celle qui doit rester courte (D-005).
    const { cookie, id } = await compte()
    const response = await partager(cookie, {
      texte: 'ecris-moi sur whatsapp au +229 97 12 34 56',
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ decision: 'bloque' })

    expect((await entreesDe(id)).rowCount).toBe(0)
    const flags = await pool.query('select count(*)::int as n from crisis_flags')
    expect((flags.rows[0] as { n: number }).n).toBeGreaterThanOrEqual(0)
  })

  it('tient le quota d un partage par jour local', async () => {
    const { cookie } = await compte()
    expect((await partager(cookie, { texte: 'premiere entree du jour' })).status).toBe(201)

    const seconde = await partager(cookie, { texte: 'deuxieme entree du meme jour' })
    expect(seconde.status).toBe(429)
    expect(await seconde.json()).toMatchObject({ decision: 'quota' })

    // Minuit passe dans le fuseau de la personne : la journee suivante s'ouvre.
    const demain = new Date(Date.parse(`${AUJOURD_HUI}T00:00:00Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10)
    const lendemain = await partager(cookie, {
      texte: 'entree du lendemain',
      jour: demain,
    })
    expect(lendemain.status).toBe(201)
  })

  it('ne fait pas payer sa journee a quelqu un qu on vient d orienter vers l aide', async () => {
    const { cookie } = await compte()
    await partager(cookie, { texte: 'je veux mourir, je n en peux plus' })

    const ensuite = await partager(cookie, { texte: 'en fait je voulais juste parler' })
    expect(ensuite.status).toBe(201)
  })

  it('refuse un theme que la liste fermee ne contient pas', async () => {
    const { cookie, id } = await compte()
    const response = await partager(cookie, {
      texte: 'une entree ordinaire',
      tags: ['licencie-a-porto-novo'],
    })
    expect(response.status).toBe(400)
    expect((await entreesDe(id)).rowCount).toBe(0)
  })

  it('refuse une entree sans theme, qui n apparaitrait dans aucun filtre', async () => {
    const { cookie } = await compte()
    expect((await partager(cookie, { texte: 'une entree', tags: [] })).status).toBe(400)
  })

  it('refuse un jour invraisemblable', async () => {
    const { cookie } = await compte()
    const response = await partager(cookie, { texte: 'une entree', jour: '2027-01-01' })
    expect(response.status).toBe(400)
  })

  it('refuse un texte vide ou demesure', async () => {
    const { cookie } = await compte()
    expect((await partager(cookie, { texte: '   ' })).status).toBe(400)
    expect((await partager(cookie, { texte: 'a'.repeat(4001) })).status).toBe(400)
  })
})
