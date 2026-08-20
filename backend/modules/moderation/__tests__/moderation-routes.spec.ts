// @vitest-environment node
/**
 * L'outil de moderation, de bout en bout : vrai serveur, vraie base.
 *
 * Le test qui protege le plus est celui du garde-fou d'acces. Un service teste
 * seul dirait que la file se lit ; il ne dirait rien du fait que n'importe qui
 * peut la lire. Le controle du role ne vit que dans la couche HTTP, il se teste
 * donc a travers elle.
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

const SCHEMA = 'test_moderation'
const suite = TEST_DATABASE_URL === undefined ? describe.skip : describe

suite('outil de moderation', () => {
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

  /** Cree un compte et rend son cookie, comme un navigateur le renverrait. */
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

  const promouvoir = (accountId: string) =>
    pool.query("update accounts set role = 'moderation' where id = $1", [accountId])

  /** Une entree partagee, signalee en crise. */
  const entreeSignalee = async (authorId: string, body: string): Promise<string> => {
    const entry = await pool.query<{ id: string }>(
      `insert into journal_entries (author_id, body, shared_day)
       values ($1, $2, current_date) returning id`,
      [authorId, body]
    )
    const id = entry.rows[0]?.id as string
    await pool.query(
      `insert into crisis_flags (target_kind, target_id, signals)
       values ('entree', $1, array['intention-explicite'])`,
      [id]
    )
    return id
  }

  it('reste introuvable sans session', async () => {
    const response = await fetch(`${base}/moderation`)
    expect(response.status).toBe(404)
  })

  it('reste introuvable pour un compte ordinaire', async () => {
    // Le point du test : avoir un compte valide ne suffit pas. Et c'est un 404,
    // pas un 403 - rien a gagner a confirmer que l'outil est a cette adresse.
    const { cookie } = await compte()
    const response = await fetch(`${base}/moderation`, { headers: { cookie } })
    expect(response.status).toBe(404)
    expect(await response.text()).not.toContain('Modération')
  })

  it('ouvre la file a un compte promu', async () => {
    const { cookie, id } = await compte()
    await promouvoir(id)
    await entreeSignalee(id, 'je veux mourir')

    const response = await fetch(`${base}/moderation`, { headers: { cookie } })
    expect(response.status).toBe(200)
    const page = await response.text()
    expect(page).toContain('Signal de crise')
    expect(page).toContain('je veux mourir')
    expect(page).toContain('intention-explicite')
  })

  it('masque reellement une entree, et pas seulement a l ecran', async () => {
    const { cookie, id } = await compte()
    await promouvoir(id)
    const entree = await entreeSignalee(id, 'contenu a masquer')

    const action = await fetch(`${base}/moderation/entree/${entree}/masquer`, {
      method: 'POST',
      headers: { cookie },
      redirect: 'manual',
    })
    expect(action.status).toBe(303)

    const stored = await pool.query<{ status: string }>(
      'select status from journal_entries where id = $1',
      [entree]
    )
    expect(stored.rows[0]?.status).toBe('bloque')
  })

  it('refuse l action a un compte ordinaire', async () => {
    const moderateur = await compte()
    await promouvoir(moderateur.id)
    const entree = await entreeSignalee(moderateur.id, 'contenu intact')

    const intrus = await compte()
    const action = await fetch(`${base}/moderation/entree/${entree}/masquer`, {
      method: 'POST',
      headers: { cookie: intrus.cookie },
      redirect: 'manual',
    })
    expect(action.status).toBe(404)

    const stored = await pool.query<{ status: string }>(
      'select status from journal_entries where id = $1',
      [entree]
    )
    expect(stored.rows[0]?.status).toBe('en_revue')
  })

  it('sort de la file ce qui a ete relu, une fois et pas deux', async () => {
    const { cookie, id } = await compte()
    await promouvoir(id)
    const entree = await entreeSignalee(id, 'contenu relu')
    const flag = await pool.query<{ id: string }>(
      'select id from crisis_flags where target_id = $1',
      [entree]
    )
    const flagId = flag.rows[0]?.id as string

    await fetch(`${base}/moderation/crise/${flagId}/traite`, {
      method: 'POST',
      headers: { cookie },
      redirect: 'manual',
    })
    const premiere = await pool.query<{ reviewed_at: Date }>(
      'select reviewed_at from crisis_flags where id = $1',
      [flagId]
    )
    expect(premiere.rows[0]?.reviewed_at).not.toBeNull()

    // Un second clic ne doit pas repousser la date : c'est elle qui donne
    // l'anciennete de la file, donc le declenchement de la regle de saturation.
    await fetch(`${base}/moderation/crise/${flagId}/traite`, {
      method: 'POST',
      headers: { cookie },
      redirect: 'manual',
    })
    const seconde = await pool.query<{ reviewed_at: Date }>(
      'select reviewed_at from crisis_flags where id = $1',
      [flagId]
    )
    expect(seconde.rows[0]?.reviewed_at).toEqual(premiere.rows[0]?.reviewed_at)

    const page = await (await fetch(`${base}/moderation`, { headers: { cookie } })).text()
    expect(page).not.toContain('contenu relu')
  })

  it('n enregistre qu un signalement par personne et par cible', async () => {
    const moderateur = await compte()
    await promouvoir(moderateur.id)
    const entree = await entreeSignalee(moderateur.id, 'contenu signale deux fois')
    const signaleur = await compte()

    const signaler = () =>
      pool.query(
        `insert into reports (reporter_id, target_kind, target_id, reason)
         values ($1, 'entree', $2, 'coordonnees')`,
        [signaleur.id, entree]
      )

    await signaler()
    // Re-signaler dix fois ne doit pas peser dix fois dans la file, sinon la file
    // se pilote depuis l'exterieur.
    await expect(signaler()).rejects.toThrow()
  })
})
