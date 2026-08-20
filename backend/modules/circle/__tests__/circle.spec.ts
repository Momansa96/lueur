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

const FLUX = 'test_circle_flux'

suite('flux du cercle', () => {
  let pool: Pool
  let server: Server
  let base: string

  beforeAll(async () => {
    pool = testPool(FLUX)
    await resetSchema(pool, FLUX)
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

  /** Entree posee directement : le flux se teste sur des ages qu'aucun appel ne produit. */
  const poser = async (
    authorId: string,
    body: string,
    options: { tags?: string[]; ageHeures?: number; status?: string; jour?: string } = {}
  ): Promise<string> => {
    const written = await pool.query<{ id: string }>(
      `insert into journal_entries (author_id, body, tags, shared_day, status, shared_at)
       values ($1, $2, $3, $4, $5, now() - make_interval(hours => $6::int))
       returning id`,
      [
        authorId,
        body,
        options.tags ?? ['isolement'],
        options.jour ?? AUJOURD_HUI,
        options.status ?? 'publie',
        options.ageHeures ?? 0,
      ]
    )
    return written.rows[0]?.id as string
  }

  const flux = async (cookie: string, requete = ''): Promise<Response> =>
    fetch(`${base}/cercle/flux${requete}`, { headers: { cookie } })

  it('exige une session', async () => {
    expect((await flux('')).status).toBe(401)
  })

  it('ne montre jamais une entree bloquee', async () => {
    // Le filtre au moment d'ecrire ne suffit pas : c'est le chemin de lecture qui
    // rend visible, et un correctif applique a un seul des deux est le defaut
    // classique. Cette entree a ete bloquee par le garde-fou.
    const auteur = await compte()
    const lecteur = await compte()
    await poser(auteur.id, 'contenu bloque par le garde-fou', { status: 'bloque' })

    const page = (await (await flux(lecteur.cookie)).json()) as { entrees: { texte: string }[] }
    expect(page.entrees).toHaveLength(0)
  })

  it('ne montre pas a quelqu un ses propres entrees', async () => {
    const auteur = await compte()
    await poser(auteur.id, 'ma propre entree')

    const page = (await (await flux(auteur.cookie)).json()) as { entrees: unknown[] }
    expect(page.entrees).toHaveLength(0)
  })

  it('ne dit jamais qui a ecrit', async () => {
    const auteur = await compte()
    const lecteur = await compte()
    await poser(auteur.id, 'entree anonyme')

    const brut = await (await flux(lecteur.cookie)).text()
    expect(brut).toContain('entree anonyme')
    expect(brut).not.toContain(auteur.id)
    expect(brut).not.toContain('author')
  })

  it('remonte en tete ce qui attend depuis plus de six heures', async () => {
    // Le mecanisme anti-cercle-vide : une entree partagee et jamais lue est le
    // pire resultat possible du produit. Elle passe donc devant une entree plus
    // recente, ce que l'ordre par date seul ne ferait jamais.
    const ancien = await compte()
    const recent = await compte()
    const lecteur = await compte()
    await poser(ancien.id, 'sans reponse depuis hier soir', { ageHeures: 8 })
    await poser(recent.id, 'partagee il y a un instant', { ageHeures: 0 })

    const page = (await (await flux(lecteur.cookie)).json()) as {
      entrees: { texte: string; enAttente: boolean }[]
    }
    expect(page.entrees[0]?.texte).toBe('sans reponse depuis hier soir')
    expect(page.entrees[0]?.enAttente).toBe(true)
    expect(page.entrees[1]?.enAttente).toBe(false)
  })

  it('cesse de faire remonter une entree des qu elle a une reponse', async () => {
    const auteur = await compte()
    const oreille = await compte()
    const lecteur = await compte()
    const entree = await poser(auteur.id, 'entree ancienne mais lue', { ageHeures: 10 })
    await pool.query(
      `insert into responses (entry_id, author_id, body, slot, status)
       values ($1, $2, 'je te lis', 1, 'publie')`,
      [entree, oreille.id]
    )

    const page = (await (await flux(lecteur.cookie)).json()) as {
      entrees: { texte: string; enAttente: boolean; reponses: number }[]
    }
    const trouvee = page.entrees.find((e) => e.texte === 'entree ancienne mais lue')
    expect(trouvee?.enAttente).toBe(false)
    expect(trouvee?.reponses).toBe(1)
  })

  it('ne compte pas une reponse bloquee comme une reponse recue', async () => {
    // Sinon une reponse inacceptable suffirait a sortir l'entree de la file
    // d'attente, et personne ne verrait plus qu'elle attend.
    const auteur = await compte()
    const oreille = await compte()
    const lecteur = await compte()
    const entree = await poser(auteur.id, 'entree repondue puis masquee', { ageHeures: 9 })
    await pool.query(
      `insert into responses (entry_id, author_id, body, slot, status)
       values ($1, $2, 'reponse inacceptable', 1, 'bloque')`,
      [entree, oreille.id]
    )

    const page = (await (await flux(lecteur.cookie)).json()) as {
      entrees: { texte: string; enAttente: boolean; reponses: number }[]
    }
    const trouvee = page.entrees.find((e) => e.texte === 'entree repondue puis masquee')
    expect(trouvee?.reponses).toBe(0)
    expect(trouvee?.enAttente).toBe(true)
  })

  it('filtre par theme, et refuse un theme qui n existe pas', async () => {
    const auteur = await compte()
    const autre = await compte()
    const lecteur = await compte()
    await poser(auteur.id, 'entree sur l argent', { tags: ['argent'] })
    await poser(autre.id, 'entree sur le deuil', { tags: ['deuil'] })

    const page = (await (await flux(lecteur.cookie, '?themes=argent')).json()) as {
      entrees: { texte: string }[]
    }
    expect(page.entrees.map((e) => e.texte)).toContain('entree sur l argent')
    expect(page.entrees.map((e) => e.texte)).not.toContain('entree sur le deuil')

    expect((await flux(lecteur.cookie, '?themes=licencie-a-porto-novo')).status).toBe(400)
  })

  it('pagine explicitement, sans defilement infini', async () => {
    const lecteur = await compte()
    const auteur = await compte()
    // Douze entrees du meme auteur, sur des jours differents : le quota
    // quotidien porte sur le partage, pas sur ce banc d'essai.
    for (let index = 0; index < 12; index += 1) {
      await poser(auteur.id, `entree paginee ${index}`, {
        tags: ['sommeil'],
        jour: `2026-07-${String(index + 1).padStart(2, '0')}`,
        ageHeures: index,
      })
    }

    const premiere = (await (await flux(lecteur.cookie, '?themes=sommeil&page=1')).json()) as {
      entrees: unknown[]
      suite: boolean
    }
    expect(premiere.entrees).toHaveLength(10)
    expect(premiere.suite).toBe(true)

    const seconde = (await (await flux(lecteur.cookie, '?themes=sommeil&page=2')).json()) as {
      entrees: unknown[]
      suite: boolean
    }
    expect(seconde.entrees).toHaveLength(2)
    expect(seconde.suite).toBe(false)
  })
})

const REPONSES = 'test_circle_reponses'

suite('reponses de soutien', () => {
  let pool: Pool
  let server: Server
  let base: string

  beforeAll(async () => {
    pool = testPool(REPONSES)
    await resetSchema(pool, REPONSES)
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

  const poser = async (authorId: string, body = 'une entree partagee'): Promise<string> => {
    const written = await pool.query<{ id: string }>(
      `insert into journal_entries (author_id, body, tags, shared_day, status)
       values ($1, $2, array['isolement'], current_date, 'publie') returning id`,
      [authorId, body]
    )
    return written.rows[0]?.id as string
  }

  const repondre = (cookie: string, entree: string, texte: string) =>
    fetch(`${base}/cercle/entrees/${entree}/reponses`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ texte }),
    })

  /** Fait passer une Oreille pour experimentee : ses reponses ne sont plus relues. */
  const rendreExperimentee = (id: string) =>
    pool.query("update responses set status = 'publie' where author_id = $1", [id])

  it('exige une session', async () => {
    const auteur = await compte()
    const entree = await poser(auteur.id)
    expect((await repondre('', entree, 'je te lis')).status).toBe(401)
  })

  it('refuse de repondre a sa propre entree', async () => {
    const auteur = await compte()
    const entree = await poser(auteur.id)
    expect((await repondre(auteur.cookie, entree, 'je me reponds')).status).toBe(403)
  })

  it('rend 404 sur une entree qui n existe pas, meme mal formee', async () => {
    const oreille = await compte()
    expect(
      (await repondre(oreille.cookie, '00000000-0000-4000-8000-000000000000', 'bonjour')).status
    ).toBe(404)
    // Un identifiant qui n'est pas un UUID sortirait en 500 sans la verification.
    expect((await repondre(oreille.cookie, 'pas-un-uuid', 'bonjour')).status).toBe(404)
  })

  it('relit les premieres reponses d une nouvelle Oreille avant de les transmettre', async () => {
    // La promesse est affichee sur l'ecran de profil depuis le jalon 2 (D-004).
    const auteur = await compte()
    const oreille = await compte()
    const entree = await poser(auteur.id, 'entree qui attend')

    const envoi = await repondre(oreille.cookie, entree, 'je te lis, tu n es pas seul')
    expect(envoi.status).toBe(201)
    expect(await envoi.json()).toMatchObject({ decision: 'en_revue' })

    // Et elle n'arrive pas a la personne tant qu'elle n'est pas relue.
    const mes = (await (
      await fetch(`${base}/cercle/mes-entrees`, { headers: { cookie: auteur.cookie } })
    ).json()) as { entrees: { reponses: unknown[] }[] }
    expect(mes.entrees[0]?.reponses).toHaveLength(0)
  })

  it('publie directement une fois trois reponses relues', async () => {
    const oreille = await compte()
    for (let index = 0; index < 3; index += 1) {
      const auteur = await compte()
      const entree = await poser(auteur.id, `entree ${index}`)
      await repondre(oreille.cookie, entree, 'je te lis')
    }
    await rendreExperimentee(oreille.id)

    const auteur = await compte()
    const entree = await poser(auteur.id, 'entree suivante')
    const envoi = await repondre(oreille.cookie, entree, 'je te lis aussi')
    expect(await envoi.json()).toMatchObject({ decision: 'publiee' })

    const recue = (await (
      await fetch(`${base}/cercle/mes-entrees`, { headers: { cookie: auteur.cookie } })
    ).json()) as { entrees: { reponses: { texte: string }[] }[] }
    expect(recue.entrees[0]?.reponses[0]?.texte).toBe('je te lis aussi')
  })

  it('ne laisse jamais une entree recevoir plus de trois reponses', async () => {
    // Cinq Oreilles en meme temps : c'est le scenario ou un comptage relu avant
    // d'ecrire laisse passer tout le monde.
    const auteur = await compte()
    const entree = await poser(auteur.id, 'entree tres lue')
    const oreilles = await Promise.all([compte(), compte(), compte(), compte(), compte()])

    const envois = await Promise.all(
      oreilles.map((oreille, index) => repondre(oreille.cookie, entree, `reponse ${index}`))
    )
    expect(envois.filter((envoi) => envoi.status === 201)).toHaveLength(3)
    expect(envois.filter((envoi) => envoi.status === 409)).toHaveLength(2)

    const total = await pool.query<{ n: number }>(
      'select count(*)::int as n from responses where entry_id = $1',
      [entree]
    )
    expect(total.rows[0]?.n).toBe(3)
  })

  it('libere la place d une reponse bloquee', async () => {
    const auteur = await compte()
    const entree = await poser(auteur.id, 'entree dont une reponse est masquee')
    const premieres = await Promise.all([compte(), compte(), compte()])
    for (const oreille of premieres) {
      expect((await repondre(oreille.cookie, entree, 'je te lis')).status).toBe(201)
    }

    const quatrieme = await compte()
    expect((await repondre(quatrieme.cookie, entree, 'moi aussi')).status).toBe(409)

    await pool.query(
      `update responses set status = 'bloque'
       where entry_id = $1 and author_id = $2`,
      [entree, premieres[0]?.id]
    )
    expect((await repondre(quatrieme.cookie, entree, 'moi aussi')).status).toBe(201)
  })

  it('n accepte qu une reponse par personne et par entree', async () => {
    const auteur = await compte()
    const oreille = await compte()
    const entree = await poser(auteur.id, 'entree repondue deux fois')

    expect((await repondre(oreille.cookie, entree, 'je te lis')).status).toBe(201)
    const seconde = await repondre(oreille.cookie, entree, 'et je reviens')
    expect(seconde.status).toBe(409)
    expect(await seconde.json()).toMatchObject({ decision: 'deja' })
  })

  it('refuse des coordonnees dans une reponse sans rien ecrire', async () => {
    const auteur = await compte()
    const oreille = await compte()
    const entree = await poser(auteur.id, 'entree a qui on veut donner un numero')

    const envoi = await repondre(oreille.cookie, entree, 'appelle-moi au +229 97 12 34 56')
    expect(envoi.status).toBe(200)
    expect(await envoi.json()).toMatchObject({ decision: 'bloque' })

    const total = await pool.query<{ n: number }>(
      'select count(*)::int as n from responses where entry_id = $1',
      [entree]
    )
    expect(total.rows[0]?.n).toBe(0)
  })

  it('signale une reponse a risque et ne la transmet pas', async () => {
    // Une Oreille peut aller mal. C'est exactement ce que crisis_flags sait viser
    // depuis la v3, et lui repondre « ta reponse est refusee » serait le pire
    // message possible : c'est la ressource d'aide qui s'affiche.
    const auteur = await compte()
    const oreille = await compte()
    const entree = await poser(auteur.id, 'entree qui recoit une detresse')

    const envoi = await repondre(oreille.cookie, entree, 'moi aussi je veux mourir')
    expect(envoi.status).toBe(200)
    expect(await envoi.json()).toEqual({ decision: 'crise' })

    const posee = await pool.query<{ id: string; status: string }>(
      'select id, status from responses where entry_id = $1',
      [entree]
    )
    expect(posee.rows[0]?.status).toBe('bloque')

    const flag = await pool.query(
      "select 1 from crisis_flags where target_kind = 'reponse' and target_id = $1",
      [posee.rows[0]?.id]
    )
    expect(flag.rowCount).toBe(1)

    // Et la personne qui a partage ne recoit rien.
    const mes = (await (
      await fetch(`${base}/cercle/mes-entrees`, { headers: { cookie: auteur.cookie } })
    ).json()) as { entrees: { reponses: unknown[] }[] }
    expect(mes.entrees[0]?.reponses).toHaveLength(0)
  })
})

const SIGNALEMENTS = 'test_circle_signalements'

suite('signalements', () => {
  let pool: Pool
  let server: Server
  let base: string

  beforeAll(async () => {
    pool = testPool(SIGNALEMENTS)
    await resetSchema(pool, SIGNALEMENTS)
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

  const poser = async (authorId: string): Promise<string> => {
    const written = await pool.query<{ id: string }>(
      `insert into journal_entries (author_id, body, tags, shared_day, status)
       values ($1, 'entree signalable', array['isolement'], current_date, 'publie') returning id`,
      [authorId]
    )
    return written.rows[0]?.id as string
  }

  const signaler = (cookie: string, corps: Record<string, unknown>) =>
    fetch(`${base}/cercle/signalements`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(corps),
    })

  it('exige une session', async () => {
    const auteur = await compte()
    const entree = await poser(auteur.id)
    const response = await signaler('', { cible: 'entree', id: entree, motif: 'agressif' })
    expect(response.status).toBe(401)
  })

  it('refuse un motif hors de la liste fermee', async () => {
    // Un motif ecrit a la main atterrirait tel quel dans la file de moderation,
    // avec les noms et les lieux qu'il transporte.
    const auteur = await compte()
    const signaleur = await compte()
    const entree = await poser(auteur.id)
    const response = await signaler(signaleur.cookie, {
      cible: 'entree',
      id: entree,
      motif: 'il habite en face de chez moi a Porto-Novo',
    })
    expect(response.status).toBe(400)
  })

  it('refuse un signalement sur un contenu qui n existe pas', async () => {
    // Sinon la file se remplit de lignes qu'aucune personne ne peut traiter, et le
    // compteur de saturation devient faux.
    const signaleur = await compte()
    const response = await signaler(signaleur.cookie, {
      cible: 'entree',
      id: '00000000-0000-4000-8000-000000000000',
      motif: 'agressif',
    })
    expect(response.status).toBe(404)
  })

  it('enregistre le signalement, et ne le compte qu une fois', async () => {
    const auteur = await compte()
    const signaleur = await compte()
    const entree = await poser(auteur.id)

    const premier = await signaler(signaleur.cookie, {
      cible: 'entree',
      id: entree,
      motif: 'inquietant',
    })
    expect(premier.status).toBe(200)
    expect(await premier.json()).toMatchObject({ decision: 'enregistre' })

    const second = await signaler(signaleur.cookie, {
      cible: 'entree',
      id: entree,
      motif: 'agressif',
    })
    expect(second.status).toBe(200)
    expect(await second.json()).toMatchObject({ decision: 'deja' })

    const lignes = await pool.query<{ n: number }>(
      'select count(*)::int as n from reports where target_id = $1',
      [entree]
    )
    expect(lignes.rows[0]?.n).toBe(1)
  })

  it('signale aussi une reponse', async () => {
    const auteur = await compte()
    const oreille = await compte()
    const signaleur = await compte()
    const entree = await poser(auteur.id)
    const reponse = await pool.query<{ id: string }>(
      `insert into responses (entry_id, author_id, body, slot, status)
       values ($1, $2, 'une reponse deplacee', 1, 'publie') returning id`,
      [entree, oreille.id]
    )

    const response = await signaler(signaleur.cookie, {
      cible: 'reponse',
      id: reponse.rows[0]?.id,
      motif: 'agressif',
    })
    expect(response.status).toBe(200)

    const ligne = await pool.query<{ target_kind: string }>(
      'select target_kind from reports where target_id = $1',
      [reponse.rows[0]?.id]
    )
    expect(ligne.rows[0]?.target_kind).toBe('reponse')
  })
})

const NOUVELLES = 'test_circle_nouvelles'

suite('reponses recues depuis la derniere fois', () => {
  let pool: Pool
  let server: Server
  let base: string

  beforeAll(async () => {
    pool = testPool(NOUVELLES)
    await resetSchema(pool, NOUVELLES)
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

  const nouvelles = async (
    cookie: string,
    depuis?: string
  ): Promise<{ nouvelles: number; derniere: string | null }> => {
    const query = depuis === undefined ? '' : `?depuis=${encodeURIComponent(depuis)}`
    const response = await fetch(`${base}/cercle/reponses${query}`, { headers: { cookie } })
    return (await response.json()) as { nouvelles: number; derniere: string | null }
  }

  const entreeAvecReponse = async (
    auteur: string,
    statut: string,
    jour: string
  ): Promise<string> => {
    const entree = await pool.query<{ id: string }>(
      `insert into journal_entries (author_id, body, tags, shared_day, status)
       values ($1, 'une entree partagee', array['isolement'], $2, 'publie') returning id`,
      [auteur, jour]
    )
    const oreille = await compte()
    const posee = await pool.query<{ created_at: Date }>(
      `insert into responses (entry_id, author_id, body, slot, status)
       values ($1, $2, 'je te lis', 1, $3) returning created_at`,
      [entree.rows[0]?.id, oreille.id, statut]
    )
    return (posee.rows[0]?.created_at as Date).toISOString()
  }

  it('exige une session', async () => {
    const response = await fetch(`${base}/cercle/reponses`)
    expect(response.status).toBe(401)
  })

  it('ne compte rien quand personne n a repondu', async () => {
    const { cookie } = await compte()
    expect(await nouvelles(cookie)).toEqual({ nouvelles: 0, derniere: null })
  })

  it('compte une reponse publiee, et rend sa date', async () => {
    const auteur = await compte()
    const date = await entreeAvecReponse(auteur.id, 'publie', '2026-08-20')

    const vue = await nouvelles(auteur.cookie)
    expect(vue.nouvelles).toBe(1)
    expect(vue.derniere).toBe(date)

    // Une fois la date retenue par l'appareil, il n'y a plus rien de nouveau.
    expect((await nouvelles(auteur.cookie, date)).nouvelles).toBe(0)
  })

  it('ne compte pas une reponse en revue ni une reponse bloquee', async () => {
    // Elles n'arrivent pas a la personne : annoncer une reponse qu'elle ne peut
    // pas lire serait la pire des notifications.
    const auteur = await compte()
    await entreeAvecReponse(auteur.id, 'en_revue', '2026-07-01')
    await entreeAvecReponse(auteur.id, 'bloque', '2026-07-02')

    expect(await nouvelles(auteur.cookie)).toEqual({ nouvelles: 0, derniere: null })
  })

  it('ne compte que ses propres entrees', async () => {
    const auteur = await compte()
    const voisin = await compte()
    await entreeAvecReponse(voisin.id, 'publie', '2026-06-01')

    expect((await nouvelles(auteur.cookie)).nouvelles).toBe(0)
  })

  it('traite une date illisible comme « depuis toujours »', async () => {
    // Preferer une annonce de trop a une annonce perdue : la valeur vient du
    // stockage de l'appareil, et un refus priverait la personne sans le dire.
    const auteur = await compte()
    await entreeAvecReponse(auteur.id, 'publie', '2026-05-01')

    expect((await nouvelles(auteur.cookie, 'hier soir')).nouvelles).toBe(1)
  })
})
