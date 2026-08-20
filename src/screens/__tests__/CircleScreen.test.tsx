/**
 * L'ecran du cercle.
 *
 * Ce qui se prouve ici tient a trois choses que le service ne peut pas prouver
 * seul : l'ecran affiche ce que le serveur envoie et rien de plus (pas d'auteur),
 * il pagine explicitement, et il repete telle quelle la promesse de relecture des
 * premieres reponses au lieu de faire croire a un envoi.
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CircleScreen } from '../CircleScreen'
import { readCircleNotice, writeCircleNotice } from '../../storage/circle-notice'

type Route = { statut: number; corps: unknown }

/** Repond selon l'URL appelee, comme le ferait le serveur. */
function stubServer(routes: (url: string, init?: RequestInit) => Route): ReturnType<typeof vi.fn> {
  const stub = vi.fn((url: string, init?: RequestInit) => {
    const { statut, corps } = routes(String(url), init)
    return Promise.resolve({
      ok: statut >= 200 && statut < 300,
      status: statut,
      json: () => Promise.resolve(corps),
    })
  })
  vi.stubGlobal('fetch', stub)
  return stub
}

const UNE_ENTREE = {
  id: '11111111-1111-4111-8111-111111111111',
  texte: 'je n ai parle a personne depuis trois jours',
  tags: ['isolement'],
  partageeLe: '2026-08-19T18:00:00.000Z',
  reponses: 0,
  enAttente: true,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('le flux', () => {
  it('affiche ce qui attend une reponse, sans dire qui a ecrit', async () => {
    stubServer(() => ({ statut: 200, corps: { entrees: [UNE_ENTREE], suite: false } }))
    const { container } = render(<CircleScreen navigate={() => {}} />)

    expect(await screen.findByText(UNE_ENTREE.texte)).toBeDefined()
    expect(screen.getByText('Personne n’a encore répondu.')).toBeDefined()
    // Le libelle du theme sur l'entree lue, pas son identifiant. Le meme mot sert
    // aussi de filtre plus haut : on vise donc le tag en lecture.
    expect(container.querySelector('.tag--lecture')?.textContent).toBe('Isolement')
    expect(container.textContent).not.toContain('author')
  })

  it('propose un compte plutot qu un cercle vide quand il n y a pas de session', async () => {
    // Un cercle vide et un cercle inaccessible se ressemblent a l'ecran ; l'un des
    // deux ferait croire que personne ne partage rien.
    stubServer(() => ({ statut: 401, corps: { erreur: 'Aucune session.' } }))
    render(<CircleScreen navigate={() => {}} />)

    expect(await screen.findByText('Le cercle demande un compte')).toBeDefined()
  })

  it('pagine explicitement, sans defilement infini', async () => {
    const vues: string[] = []
    stubServer((url) => {
      vues.push(url)
      return {
        statut: 200,
        corps: { entrees: [UNE_ENTREE], suite: !url.includes('page=2') },
      }
    })
    render(<CircleScreen navigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Page suivante' }))
    await waitFor(() => expect(vues.some((url) => url.includes('page=2'))).toBe(true))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Page suivante' }).hasAttribute('disabled')).toBe(
        true
      )
    )
  })

  it('filtre par theme et repart de la premiere page', async () => {
    const vues: string[] = []
    stubServer((url) => {
      vues.push(url)
      return { statut: 200, corps: { entrees: [], suite: false } }
    })
    render(<CircleScreen navigate={() => {}} />)

    await screen.findByText('Filtrer')
    fireEvent.click(screen.getByRole('button', { name: 'Deuil' }))
    await waitFor(() => expect(vues.some((url) => url.includes('themes=deuil'))).toBe(true))
    expect(vues[vues.length - 1]).toContain('page=1')
  })
})

describe('repondre', () => {
  it('repete la promesse de relecture au lieu de faire croire a un envoi', async () => {
    stubServer((url) =>
      url.includes('/reponses')
        ? { statut: 201, corps: { decision: 'en_revue' } }
        : { statut: 200, corps: { entrees: [UNE_ENTREE], suite: false } }
    )
    render(<CircleScreen navigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Répondre' }))
    fireEvent.change(screen.getByLabelText('Ta réponse'), { target: { value: 'je te lis' } })
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))

    expect(
      await screen.findByText('Tes premières réponses sont relues avant d’être transmises.')
    ).toBeDefined()
  })

  it('affiche la ressource d aide si la reponse elle-meme porte un signal', async () => {
    // Une Oreille peut aller mal. Rien ne part, et l'aide s'affiche.
    const stub = stubServer(() => ({
      statut: 200,
      corps: { entrees: [UNE_ENTREE], suite: false },
    }))
    render(<CircleScreen navigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Répondre' }))
    fireEvent.change(screen.getByLabelText('Ta réponse'), {
      target: { value: 'moi aussi je veux mourir' },
    })
    const avant = stub.mock.calls.length
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))

    expect(await screen.findByText('Ligne 7344 — ABMS')).toBeDefined()
    expect(stub.mock.calls.length).toBe(avant)
  })
})

describe('signaler', () => {
  it('ne promet aucun delai', async () => {
    stubServer((url) =>
      url.includes('/signalements')
        ? { statut: 200, corps: { decision: 'enregistre' } }
        : { statut: 200, corps: { entrees: [UNE_ENTREE], suite: false } }
    )
    render(<CircleScreen navigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Signaler' }))
    fireEvent.click(screen.getByRole('button', { name: 'Le ton est blessant ou agressif' }))

    const message = await screen.findByText(/C’est signalé/)
    expect(message.textContent).not.toMatch(/\d+\s*(h|heure|jour)/)
  })
})

describe('mes partages', () => {
  it('rend les reponses recues, et le dit quand il n y en a pas', async () => {
    stubServer((url) =>
      url.includes('mes-entrees')
        ? {
            statut: 200,
            corps: {
              entrees: [
                {
                  id: 'a',
                  texte: 'ce que j ai partage',
                  tags: ['isolement'],
                  partageeLe: '2026-08-19T18:00:00.000Z',
                  reponses: [{ texte: 'je te lis', recueLe: '2026-08-19T20:00:00.000Z' }],
                },
                {
                  id: 'b',
                  texte: 'un autre partage',
                  tags: ['fatigue'],
                  partageeLe: '2026-08-18T18:00:00.000Z',
                  reponses: [],
                },
              ],
            },
          }
        : { statut: 200, corps: { entrees: [], suite: false } }
    )
    render(<CircleScreen navigate={() => {}} />)

    fireEvent.click(screen.getByRole('tab', { name: 'Mes partages' }))
    expect(await screen.findByText('je te lis')).toBeDefined()
    expect(screen.getByText('Pas encore de réponse.')).toBeDefined()
  })
})

describe('la boucle se referme', () => {
  const MES_PARTAGES = {
    statut: 200,
    corps: {
      entrees: [
        {
          id: 'a',
          texte: 'ce que j ai partage',
          tags: ['isolement'],
          partageeLe: '2026-08-19T18:00:00.000Z',
          reponses: [
            { texte: 'je te lis', recueLe: '2026-08-19T20:00:00.000Z' },
            { texte: 'moi aussi', recueLe: '2026-08-19T21:00:00.000Z' },
          ],
        },
      ],
    },
  }

  it('s ouvre directement sur mes partages quand on vient du bandeau', async () => {
    stubServer(() => MES_PARTAGES)
    render(<CircleScreen navigate={() => {}} volet="partages" />)

    expect(await screen.findByText('je te lis')).toBeDefined()
  })

  it('retient la reponse la plus recente affichee, et pas une autre', async () => {
    // C'est ce qui eteint le bandeau de l'accueil. Retenir la date du chargement
    // plutot que celle de la reponse rendue eteindrait aussi les reponses arrivees
    // entre les deux, sans que personne ne les ait lues.
    await writeCircleNotice({ shared: false, lastSeen: null })
    stubServer(() => MES_PARTAGES)
    render(<CircleScreen navigate={() => {}} volet="partages" />)

    await screen.findByText('moi aussi')
    await waitFor(async () =>
      expect((await readCircleNotice()).lastSeen).toBe('2026-08-19T21:00:00.000Z')
    )
  })

  it('ne retient rien quand il n y a rien a afficher', async () => {
    await writeCircleNotice({ shared: false, lastSeen: null })
    stubServer(() => ({ statut: 200, corps: { entrees: [] } }))
    render(<CircleScreen navigate={() => {}} volet="partages" />)

    await screen.findByText('Tu n’as encore rien partagé.')
    expect((await readCircleNotice()).lastSeen).toBeNull()
  })
})
