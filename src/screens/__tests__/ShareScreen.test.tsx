/**
 * L'ecran de partage, du cote de ce que la personne voit.
 *
 * Le test qui compte est celui du garde-fou : sur un signal de risque, la
 * ressource d'aide doit etre **a l'ecran**, et rien ne doit avoir quitte
 * l'appareil. Un test qui verifierait seulement la decision du service laisserait
 * passer un ecran qui l'ignore.
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ShareScreen } from '../ShareScreen'
import { deleteEntry, readEntries, saveEntry } from '../../storage/journal'

function stubFetch(status: number, body: unknown): ReturnType<typeof vi.fn> {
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

/**
 * Une seule entree dans le journal, et la meme a chaque test.
 *
 * La base est celle de l'application, pas une base injectee : c'est ce que l'ecran
 * ouvre reellement. Elle survit donc d'un test a l'autre, et deux entrees rendraient
 * ambigu le bouton sur lequel on clique.
 */
async function seed(text: string): Promise<void> {
  for (const entry of await readEntries()) await deleteEntry(entry.id)
  await saveEntry({ prompt: 'Comment vas-tu ?', text })
}

beforeEach(async () => {
  await seed('La journee a ete longue et calme.')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('partager une entree', () => {
  it('montre le texte exact avant de l envoyer', async () => {
    stubFetch(201, { decision: 'publiee', id: 'x' })
    render(<ShareScreen navigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Partager celle-ci' }))
    // Ce qui part est relu en entier : un resume ferait dire oui a autre chose.
    expect(screen.getByText('Ce qui part')).toBeDefined()
    expect(screen.getAllByText('La journee a ete longue et calme.').length).toBeGreaterThan(0)
  })

  it('n envoie rien tant qu aucun theme n est choisi', async () => {
    const stub = stubFetch(201, { decision: 'publiee', id: 'x' })
    render(<ShareScreen navigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Partager celle-ci' }))
    const envoyer = screen.getByRole('button', { name: 'Partager' })
    expect(envoyer.hasAttribute('disabled')).toBe(true)
    fireEvent.click(envoyer)
    expect(stub).not.toHaveBeenCalled()
  })

  it('partage avec un theme, et confirme seulement apres le serveur', async () => {
    const stub = stubFetch(201, { decision: 'publiee', id: 'x' })
    render(<ShareScreen navigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Partager celle-ci' }))
    fireEvent.click(screen.getByRole('button', { name: 'Isolement' }))
    fireEvent.click(screen.getByRole('button', { name: 'Partager' }))

    await waitFor(() => expect(screen.getByText("C'est partagé")).toBeDefined())
    expect(stub).toHaveBeenCalledTimes(1)
    const [, init] = stub.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toMatchObject({ tags: ['isolement'] })
  })

  it('ne laisse pas choisir un quatrieme theme', async () => {
    stubFetch(201, { decision: 'publiee', id: 'x' })
    render(<ShareScreen navigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Partager celle-ci' }))
    for (const nom of ['Isolement', 'Fatigue', 'Honte']) {
      fireEvent.click(screen.getByRole('button', { name: nom }))
    }
    expect(screen.getByRole('button', { name: 'Deuil' }).hasAttribute('disabled')).toBe(true)
  })
})

describe('le garde-fou de crise', () => {
  beforeEach(async () => {
    await seed('je veux mourir, je n en peux plus')
  })

  it('affiche la ressource d aide et ne laisse rien partir', async () => {
    const stub = stubFetch(201, { decision: 'publiee', id: 'x' })
    render(<ShareScreen navigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Partager celle-ci' }))
    fireEvent.click(screen.getByRole('button', { name: 'Isolement' }))
    fireEvent.click(screen.getByRole('button', { name: 'Partager' }))

    await waitFor(() =>
      expect(screen.getByText('Urgences psychiatriques — CNHU de Cotonou')).toBeDefined()
    )
    expect(screen.getByText('Ligne 7344 — ABMS')).toBeDefined()
    // Rien n'a quitte l'appareil, et l'aide s'affiche quand meme : hors ligne, ce
    // serait le seul comportement possible.
    expect(stub).not.toHaveBeenCalled()
  })

  it('ne se lit pas comme un rejet', async () => {
    stubFetch(201, { decision: 'publiee', id: 'x' })
    render(<ShareScreen navigate={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Partager celle-ci' }))
    fireEvent.click(screen.getByRole('button', { name: 'Isolement' }))
    fireEvent.click(screen.getByRole('button', { name: 'Partager' }))

    const message = await screen.findByText(/reste ici, sur ton téléphone/)
    expect(message.textContent).not.toMatch(/refus|interdit|impossible|erreur/i)
  })
})
