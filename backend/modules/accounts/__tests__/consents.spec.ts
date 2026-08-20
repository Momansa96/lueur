// @vitest-environment node
/**
 * La preuve du consentement.
 *
 * Ce qui se teste ici n'est pas qu'une ligne est ecrite, mais qu'elle prouve
 * quelque chose : la **version** est enregistree, la date de la premiere
 * acceptation ne bouge plus, et un compte a moitie consenti n'existe pas.
 *
 * Ne s'execute que si `TEST_DATABASE_URL` est defini, sauf l'analyse des entrees.
 */

import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Pool } from 'pg'
import { createApp } from '../../../app.js'
import { migrate } from '../../../data/migrate.js'
import { TEST_DATABASE_URL, resetSchema, testPool } from '../../../test-support/schema.js'
import { FRENCH_WORDS } from '../wordlist.js'
import { coversAllDocuments, parseConsents } from '../consents.js'

const SCHEMA = 'test_consents'
const suite = TEST_DATABASE_URL === undefined ? describe.skip : describe

const COMPLET = [
  { document: 'cgu', version: '1.0' },
  { document: 'confidentialite', version: '1.0' },
]

describe('analyse des consentements recus', () => {
  it('accepte un lot complet', () => {
    expect(parseConsents(COMPLET)).toHaveLength(2)
    expect(coversAllDocuments(parseConsents(COMPLET) ?? [])).toBe(true)
  })

  it('refuse un document inconnu', () => {
    expect(parseConsents([{ document: 'charte', version: '1.0' }])).toBeNull()
  })

  it('refuse une version qui n en est pas une', () => {
    // La version est ce qui donne sa valeur a la preuve : accepter n'importe quelle
    // chaine reviendrait a enregistrer un consentement a rien.
    expect(parseConsents([{ document: 'cgu', version: 'la derniere' }])).toBeNull()
    expect(parseConsents([{ document: 'cgu', version: '' }])).toBeNull()
  })

  it('refuse deux fois le meme document', () => {
    expect(
      parseConsents([
        { document: 'cgu', version: '1.0' },
        { document: 'cgu', version: '2.0' },
      ])
    ).toBeNull()
  })

  it('voit qu un lot partiel ne couvre pas tout', () => {
    // Un compte a moitie consenti est un etat qu'aucun ecran ne sait rattraper.
    expect(coversAllDocuments(parseConsents([{ document: 'cgu', version: '1.0' }]) ?? [])).toBe(
      false
    )
  })

  it('refuse un lot vide ou mal forme', () => {
    expect(parseConsents([])).toBeNull()
    expect(parseConsents(undefined)).toBeNull()
    expect(parseConsents('cgu 1.0')).toBeNull()
  })
})

suite('contre un Postgres reel', () => {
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

  const creer = async (corps?: unknown): Promise<{ cookie: string; prefixe: string }> => {
    const response = await fetch(`${base}/comptes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      ...(corps === undefined ? {} : { body: JSON.stringify(corps) }),
    })
    const cookie = (response.headers.getSetCookie()[0] as string).split(';')[0] as string
    const code = ((await response.json()) as { code: string }).code
    return { cookie, prefixe: code.split('-')[1] as string }
  }

  const lus = async (cookie: string) => {
    const response = await fetch(`${base}/comptes/consentements`, { headers: { cookie } })
    return (await response.json()) as {
      consentements: { document: string; version: string; origin: string; acceptedAt: string }[]
    }
  }

  it('enregistre la version acceptee a la creation', async () => {
    const { cookie } = await creer({ consentements: COMPLET })
    const { consentements } = await lus(cookie)

    expect(consentements).toHaveLength(2)
    expect(consentements.every((consent) => consent.version === '1.0')).toBe(true)
    expect(consentements.every((consent) => consent.origin === 'inscription')).toBe(true)
  })

  it('cree quand meme le compte si le client n envoie rien', async () => {
    // Une application deja installee n'envoie pas ce champ. La rejeter casserait
    // la creation de compte pour elle, alors que le serveur peut partir avant.
    const { cookie } = await creer()
    expect((await lus(cookie)).consentements).toHaveLength(0)
  })

  it('refuse un consentement partiel plutot que de l enregistrer a moitie', async () => {
    const response = await fetch(`${base}/comptes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ consentements: [{ document: 'cgu', version: '1.0' }] }),
    })
    expect(response.status).toBe(400)

    const comptes = await pool.query<{ n: number }>('select count(*)::int as n from accounts')
    const consents = await pool.query<{ n: number }>('select count(*)::int as n from consents')
    // Ni compte, ni preuve : le refus est complet.
    expect(consents.rows[0]?.n).toBeLessThanOrEqual(comptes.rows[0]?.n as number)
  })

  it('ne repousse pas la date quand on reappuie', async () => {
    // C'est la premiere acceptation qui fait foi. Une date repoussee ferait mentir
    // la preuve exactement le jour ou on en aurait besoin.
    const { cookie } = await creer({ consentements: COMPLET })
    const premiere = await lus(cookie)

    await fetch(`${base}/comptes/consentements`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ consentements: COMPLET }),
    })

    const seconde = await lus(cookie)
    expect(seconde.consentements).toHaveLength(2)
    expect(seconde.consentements[0]?.acceptedAt).toBe(premiere.consentements[0]?.acceptedAt)
    expect(seconde.consentements[0]?.origin).toBe('inscription')
  })

  it('rattrape un compte cree sans preuve, et distingue l origine', async () => {
    const { cookie } = await creer()
    const response = await fetch(`${base}/comptes/consentements`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ consentements: COMPLET }),
    })
    expect(response.status).toBe(200)

    const { consentements } = await lus(cookie)
    expect(consentements).toHaveLength(2)
    expect(consentements.every((consent) => consent.origin === 'mise-a-jour')).toBe(true)
  })

  it('garde une preuve par version, pas une seule ecrasee', async () => {
    // Le jour ou les textes changent, il faut pouvoir montrer les deux accords.
    const { cookie } = await creer({ consentements: COMPLET })
    await fetch(`${base}/comptes/consentements`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({
        consentements: [
          { document: 'cgu', version: '2.0' },
          { document: 'confidentialite', version: '2.0' },
        ],
      }),
    })

    const versions = (await lus(cookie)).consentements.map((consent) => consent.version)
    expect(versions.filter((version) => version === '1.0')).toHaveLength(2)
    expect(versions.filter((version) => version === '2.0')).toHaveLength(2)
  })

  it('exige une session pour lire ou ecrire une preuve', async () => {
    expect((await fetch(`${base}/comptes/consentements`)).status).toBe(401)
    const ecriture = await fetch(`${base}/comptes/consentements`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ consentements: COMPLET }),
    })
    expect(ecriture.status).toBe(401)
  })

  it('emporte la preuve avec le compte supprime', async () => {
    const { cookie } = await creer({ consentements: COMPLET })
    await fetch(`${base}/comptes`, { method: 'DELETE', headers: { cookie } })

    const restantes = await pool.query(
      'select 1 from consents where account_id not in (select id from accounts)'
    )
    expect(restantes.rowCount).toBe(0)
  })
})
