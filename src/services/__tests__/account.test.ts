/**
 * Le client reseau du compte.
 *
 * Ce qui est teste ici n'est pas « l'appel part » mais « on ne confirme rien qu'on
 * n'ait recu ». Une reponse 201 au corps vide est le cas qui compte : le compte
 * existe peut-etre cote serveur, mais sans code il est deja perdu, et l'annoncer
 * comme cree serait un mensonge que l'ecran persisterait ensuite.
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AccountError,
  createAccount,
  hasServerSession,
  readProfile,
  recoverAccount,
  updateProfile,
} from '../account'

/** Ce que l'ecran envoie : les deux documents, avec leur version. */
const ACCORD = [
  { document: 'cgu', version: '1.0' },
  { document: 'confidentialite', version: '1.0' },
]

function respond(status: number, body: unknown): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve({
        ok: status >= 200 && status < 300,
        status,
        json: () =>
          body === undefined ? Promise.reject(new Error('vide')) : Promise.resolve(body),
      })
    )
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('creation de compte', () => {
  it('rend le code quand le serveur en renvoie un', async () => {
    respond(201, { code: 'lueur-a1b2c3d4-un-deux-trois-quatre-cinq-six' })
    await expect(createAccount(ACCORD)).resolves.toBe(
      'lueur-a1b2c3d4-un-deux-trois-quatre-cinq-six'
    )
  })

  it('echoue sur un 201 au corps vide plutot que d annoncer un compte', async () => {
    respond(201, undefined)
    await expect(createAccount(ACCORD)).rejects.toBeInstanceOf(AccountError)
  })

  it('echoue quand le corps ne porte pas de code exploitable', async () => {
    respond(201, { code: '' })
    await expect(createAccount(ACCORD)).rejects.toBeInstanceOf(AccountError)
  })

  it('echoue sur une erreur serveur', async () => {
    respond(500, { erreur: 'Creation impossible.' })
    await expect(createAccount(ACCORD)).rejects.toBeInstanceOf(AccountError)
  })

  it('envoie le cookie de session', async () => {
    respond(201, { code: 'lueur-a1b2c3d4-un-deux-trois-quatre-cinq-six' })
    await createAccount(ACCORD)
    const [, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit]
    expect(init.credentials).toBe('same-origin')
  })
})

describe('recuperation', () => {
  it('rend vrai sur succes', async () => {
    respond(200, { ok: true })
    await expect(recoverAccount('lueur-...')).resolves.toBe(true)
  })

  it('rend faux sur refus, sans distinguer la cause', async () => {
    respond(401, { erreur: 'Ce code ne correspond a aucun compte.' })
    await expect(recoverAccount('lueur-...')).resolves.toBe(false)
  })
})

describe('session', () => {
  it('ne se declare connectee que si le serveur le dit', async () => {
    respond(200, { connecte: true })
    await expect(hasServerSession()).resolves.toBe(true)

    respond(200, { connecte: false })
    await expect(hasServerSession()).resolves.toBe(false)

    respond(200, undefined)
    await expect(hasServerSession()).resolves.toBe(false)
  })
})

describe('profil', () => {
  it('rend le profil que le serveur annonce', async () => {
    respond(200, { profil: 'oreille' })
    await expect(readProfile()).resolves.toBe('oreille')
  })

  it('echoue plutot que de replier sur « partage »', async () => {
    // Un profil illisible affiche comme « partage » ferait croire a quelqu'un qui
    // s'est declare Oreille que son choix n'a pas pris - il le referait, sans
    // effet, et l'ecran continuerait a mentir.
    respond(200, { profil: 'moderateur' })
    await expect(readProfile()).rejects.toBeInstanceOf(AccountError)

    respond(200, undefined)
    await expect(readProfile()).rejects.toBeInstanceOf(AccountError)

    respond(401, { erreur: 'Aucune session.' })
    await expect(readProfile()).rejects.toBeInstanceOf(AccountError)
  })

  it('confirme la valeur ecrite par le serveur, pas celle demandee', async () => {
    respond(200, { profil: 'partage' })
    await expect(updateProfile('oreille')).resolves.toBe('partage')
  })

  it('echoue quand le serveur refuse', async () => {
    respond(400, { erreur: 'Profil inconnu.' })
    await expect(updateProfile('oreille')).rejects.toBeInstanceOf(AccountError)
  })

  it('envoie le profil demande en PUT', async () => {
    respond(200, { profil: 'oreille' })
    await updateProfile('oreille')
    const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/comptes/profil')
    expect(init.method).toBe('PUT')
    expect(init.body).toBe(JSON.stringify({ profil: 'oreille' }))
    expect(init.credentials).toBe('same-origin')
  })
})
