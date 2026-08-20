/**
 * Le client reseau du cercle.
 *
 * Deux choses se prouvent ici, et une seule est du reseau. La premiere : **rien ne
 * part** quand le filtrage local repere un signal de risque - le test verifie que
 * `fetch` n'a pas ete appele du tout, pas seulement que la decision est « crise ».
 * La seconde : le verdict du serveur prime sur celui du client, y compris quand le
 * client n'avait rien vu. Une application installee n'est pas mise a jour, et son
 * filtre peut avoir des mois de retard.
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFeed, readMyShares, report, respond, shareEntry } from '../circle'

function respondWith(status: number, body: unknown): ReturnType<typeof vi.fn> {
  const stub = vi.fn(() =>
    Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      json: () => (body === undefined ? Promise.reject(new Error('vide')) : Promise.resolve(body)),
    })
  )
  vi.stubGlobal('fetch', stub)
  return stub
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('partage', () => {
  it('n envoie rien quand le texte porte un signal de risque', async () => {
    const stub = respondWith(201, { decision: 'publiee', id: 'x' })
    await expect(
      shareEntry('je veux mourir ce soir', ['isolement'], '2026-08-20')
    ).resolves.toEqual({ decision: 'crise' })
    // Le point du test : le texte le plus intime du produit ne quitte pas
    // l'appareil, et la ressource d'aide s'affichera meme hors ligne.
    expect(stub).not.toHaveBeenCalled()
  })

  it('n envoie rien non plus quand le texte porte des coordonnees', async () => {
    const stub = respondWith(201, { decision: 'publiee', id: 'x' })
    const result = await shareEntry('appelle-moi au +229 97 12 34 56', ['isolement'], '2026-08-20')
    expect(result.decision).toBe('bloque')
    expect(stub).not.toHaveBeenCalled()
  })

  it('publie un texte ordinaire, et transmet le jour local', async () => {
    const stub = respondWith(201, { decision: 'publiee', id: 'x' })
    await expect(
      shareEntry('je n ai parle a personne depuis trois jours', ['isolement'], '2026-08-20')
    ).resolves.toEqual({ decision: 'publiee' })

    const [, init] = stub.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toMatchObject({ jour: '2026-08-20' })
  })

  it('suit le verdict du serveur quand le filtre local n avait rien vu', async () => {
    // Le cas reel : une application installee depuis des mois, dont les motifs
    // sont plus anciens que ceux du serveur.
    respondWith(200, { decision: 'crise' })
    await expect(
      shareEntry('un texte que ce client trouve anodin', ['isolement'], '2026-08-20')
    ).resolves.toEqual({ decision: 'crise' })
  })

  it('distingue le quota et l absence de session', async () => {
    respondWith(429, { decision: 'quota' })
    expect((await shareEntry('texte ordinaire', ['isolement'], '2026-08-20')).decision).toBe(
      'quota'
    )

    respondWith(401, { erreur: 'Aucune session.' })
    expect((await shareEntry('texte ordinaire', ['isolement'], '2026-08-20')).decision).toBe(
      'sans-compte'
    )
  })

  it('refuse de confirmer un partage sur une reponse illisible', async () => {
    // 201 sans decision exploitable : le partage a peut-etre eu lieu, mais
    // l'annoncer serait un mensonge que l'ecran persisterait.
    respondWith(201, undefined)
    await expect(shareEntry('texte ordinaire', ['isolement'], '2026-08-20')).rejects.toThrow()
  })
})

describe('reponse de soutien', () => {
  it('garde le meme garde-fou local que le partage', async () => {
    const stub = respondWith(201, { decision: 'publiee' })
    await expect(respond('abc', 'moi aussi je veux mourir')).resolves.toEqual({ decision: 'crise' })
    expect(stub).not.toHaveBeenCalled()
  })

  it('rend « en revue » tel quel, sans le faire passer pour un envoi', async () => {
    respondWith(201, { decision: 'en_revue' })
    await expect(respond('abc', 'je te lis')).resolves.toEqual({ decision: 'en_revue' })
  })

  it('rend le message du serveur sur un refus', async () => {
    respondWith(409, { decision: 'deja', erreur: 'Tu as deja repondu a cette entree.' })
    await expect(respond('abc', 'je te lis')).resolves.toEqual({
      decision: 'refus',
      message: 'Tu as deja repondu a cette entree.',
    })
  })
})

describe('flux', () => {
  it('passe les themes et la page dans la requete', async () => {
    const stub = respondWith(200, { entrees: [], suite: false })
    await readFeed(['isolement', 'fatigue'], 2)
    expect(String((stub.mock.calls[0] as [string])[0])).toBe(
      '/api/cercle/flux?page=2&themes=isolement%2Cfatigue'
    )
  })

  it('rend null sans session, pour que l ecran propose un compte', async () => {
    respondWith(401, { erreur: 'Aucune session.' })
    await expect(readFeed([], 1)).resolves.toBeNull()
    await expect(readMyShares()).resolves.toBeNull()
  })

  it('echoue plutot que d afficher un cercle vide sur une reponse illisible', async () => {
    // Un flux vide et un flux illisible se ressemblent a l'ecran, et l'un des deux
    // ferait croire a un cercle desert.
    respondWith(200, { entrees: 'pas un tableau' })
    await expect(readFeed([], 1)).rejects.toThrow()
  })
})

describe('signalement', () => {
  it('ne fait pas passer un second signalement pour un premier', async () => {
    respondWith(200, { decision: 'deja' })
    await expect(report('entree', 'abc', 'agressif')).resolves.toBe('deja')
  })

  it('rend « enregistre » quand le serveur l a enregistre', async () => {
    respondWith(200, { decision: 'enregistre' })
    await expect(report('reponse', 'abc', 'coordonnees')).resolves.toBe('enregistre')
  })
})
