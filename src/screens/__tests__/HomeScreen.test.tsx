/**
 * Le bandeau « on t'a repondu », sur l'accueil.
 *
 * Deux choses s'y prouvent. La premiere : **aucun appel reseau** pour quelqu'un qui
 * n'a jamais rien partage - le chemin quotidien du produit reste local, et les
 * donnees mobiles se paient au volume. La seconde : un reseau coupe n'affiche ni
 * bandeau ni erreur, l'accueil doit rester utilisable hors ligne.
 */

import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HomeScreen } from '../HomeScreen'
import { writeCircleNotice } from '../../storage/circle-notice'

function stubFetch(body: unknown, status = 200): ReturnType<typeof vi.fn> {
  const stub = vi.fn(() =>
    Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(body),
    })
  )
  vi.stubGlobal('fetch', stub)
  return stub
}

beforeEach(async () => {
  await writeCircleNotice({ shared: false, lastSeen: null })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('accueil et reponses recues', () => {
  it('n appelle pas le serveur quand rien n a jamais ete partage', async () => {
    const stub = stubFetch({ nouvelles: 3, derniere: '2026-08-20T10:00:00.000Z' })
    render(<HomeScreen navigate={() => {}} />)

    await screen.findByText('Écrire')
    expect(stub).not.toHaveBeenCalled()
    expect(screen.queryByText('Quelqu’un t’a répondu')).toBeNull()
  })

  it('annonce une reponse arrivee depuis la derniere fois', async () => {
    await writeCircleNotice({ shared: true, lastSeen: '2026-08-19T10:00:00.000Z' })
    const stub = stubFetch({ nouvelles: 1, derniere: '2026-08-20T10:00:00.000Z' })
    render(<HomeScreen navigate={() => {}} />)

    expect(await screen.findByText('Quelqu’un t’a répondu')).toBeDefined()
    // La date deja vue est bien celle qui part au serveur : sans elle, la meme
    // reponse serait annoncee a chaque ouverture.
    expect(String((stub.mock.calls[0] as [string])[0])).toContain(
      encodeURIComponent('2026-08-19T10:00:00.000Z')
    )
  })

  it('n annonce rien quand il n y a rien de nouveau', async () => {
    await writeCircleNotice({ shared: true, lastSeen: '2026-08-20T10:00:00.000Z' })
    stubFetch({ nouvelles: 0, derniere: '2026-08-20T10:00:00.000Z' })
    render(<HomeScreen navigate={() => {}} />)

    await screen.findByText('Écrire')
    expect(screen.queryByText('Quelqu’un t’a répondu')).toBeNull()
  })

  it('reste silencieux et utilisable quand le reseau ne repond pas', async () => {
    await writeCircleNotice({ shared: true, lastSeen: null })
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('hors ligne')))
    )
    render(<HomeScreen navigate={() => {}} />)

    // Le check-in du jour reste propose : c'est le chemin local, il ne depend de
    // rien. Et aucun bandeau d'erreur ne vient inquieter pour une nouvelle qu'on
    // n'a pas pu aller chercher.
    expect(await screen.findByText('Comment était ta journée ?')).toBeDefined()
    await waitFor(() => expect(screen.queryByText('Quelqu’un t’a répondu')).toBeNull())
    expect(screen.queryByText("Ça n'a pas été enregistré")).toBeNull()
  })
})
