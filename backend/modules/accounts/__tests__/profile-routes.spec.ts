// @vitest-environment node
/**
 * Le profil vu du reseau, contre un vrai Postgres et un vrai serveur.
 *
 * Le service seul ne prouve pas grand-chose ici : ce qui protege le compte, c'est
 * que la route refuse sans cookie et refuse une valeur inventee. Ces deux
 * comportements ne vivent que dans la couche HTTP, ils se testent donc a travers
 * elle - un test qui appellerait `updateProfile` directement passerait meme si la
 * route laissait tout entrer.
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
import { FRENCH_WORDS } from '../wordlist.js'

const SCHEMA = 'test_profil_routes'
const suite = TEST_DATABASE_URL === undefined ? describe.skip : describe

suite('routes du profil', () => {
  let pool: Pool
  let server: Server
  let base: string

  beforeAll(async () => {
    pool = testPool(SCHEMA)
    await resetSchema(pool, SCHEMA)
    await migrate(pool)

    // secureCookies a false : le banc d'essai parle en clair sur localhost, un
    // cookie Secure n'y serait tout simplement pas renvoye.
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

  /** Cree un compte et rend le cookie de session, tel qu'un navigateur le renverrait. */
  const nouveauCompte = async (): Promise<string> => {
    const response = await fetch(`${base}/comptes`, { method: 'POST' })
    expect(response.status).toBe(201)
    const cookie = response.headers.getSetCookie()[0]
    return (cookie as string).split(';')[0] as string
  }

  const lireProfil = (cookie?: string): Promise<Response> =>
    fetch(`${base}/comptes/profil`, {
      headers: cookie === undefined ? {} : { cookie },
    })

  const ecrireProfil = (profil: unknown, cookie?: string): Promise<Response> =>
    fetch(`${base}/comptes/profil`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        ...(cookie === undefined ? {} : { cookie }),
      },
      body: JSON.stringify({ profil }),
    })

  it('refuse de lire un profil sans session', async () => {
    expect((await lireProfil()).status).toBe(401)
  })

  it('refuse d ecrire un profil sans session', async () => {
    expect((await ecrireProfil('oreille')).status).toBe(401)
  })

  it('rend « partage » a un compte qui vient d etre cree', async () => {
    const cookie = await nouveauCompte()
    const response = await lireProfil(cookie)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ profil: 'partage' })
  })

  it('enregistre le changement et le rend a la relecture', async () => {
    const cookie = await nouveauCompte()
    const ecrit = await ecrireProfil('oreille', cookie)
    expect(ecrit.status).toBe(200)
    expect(await ecrit.json()).toEqual({ profil: 'oreille' })

    expect(await (await lireProfil(cookie)).json()).toEqual({ profil: 'oreille' })
  })

  it.each([
    ['valeur inventee', 'moderateur'],
    ['casse differente', 'Oreille'],
    ['champ absent', undefined],
    ['nombre', 1],
  ])('refuse %s sans rien changer', async (_cas, saisie) => {
    const cookie = await nouveauCompte()
    await ecrireProfil('oreille', cookie)

    const refus = await ecrireProfil(saisie, cookie)
    expect(refus.status).toBe(400)
    // Le refus ne doit pas non plus remettre le profil au defaut au passage.
    expect(await (await lireProfil(cookie)).json()).toEqual({ profil: 'oreille' })
  })

  it('ne rend plus de profil apres suppression du compte', async () => {
    const cookie = await nouveauCompte()
    expect((await fetch(`${base}/comptes`, { method: 'DELETE', headers: { cookie } })).status).toBe(
      204
    )

    // Le cookie est toujours dans la main du navigateur : c'est la session en base
    // qui a disparu. La route doit s'appuyer sur elle, pas sur la presence du cookie.
    expect((await lireProfil(cookie)).status).toBe(401)
    expect((await ecrireProfil('oreille', cookie)).status).toBe(401)
  })
})
