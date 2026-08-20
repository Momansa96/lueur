/**
 * La porte du consentement.
 *
 * Un consentement precoche n'est pas un consentement, et un compte cree sans
 * preuve est un compte qu'on ne saura pas justifier. Ces deux phrases sont
 * exactement ce que ces tests gardent.
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountScreen } from '../AccountScreen'
import { writeLocalAccount } from '../../storage/account'

function stubFetch(body: unknown, status = 201): ReturnType<typeof vi.fn> {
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
  await writeLocalAccount({ linked: false })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('creation de compte', () => {
  it('ne coche rien a l avance', async () => {
    stubFetch({ code: 'lueur-a1b2c3d4-un-deux-trois-quatre-cinq-six' })
    render(<AccountScreen navigate={() => {}} />)

    const case_ = (await screen.findByRole('checkbox')) as HTMLInputElement
    expect(case_.checked).toBe(false)
  })

  it('n autorise pas la creation tant que l accord n est pas donne', async () => {
    const stub = stubFetch({ code: 'lueur-a1b2c3d4-un-deux-trois-quatre-cinq-six' })
    render(<AccountScreen navigate={() => {}} />)

    const creer = await screen.findByRole('button', { name: 'Créer un compte' })
    expect(creer.hasAttribute('disabled')).toBe(true)
    fireEvent.click(creer)
    expect(stub).not.toHaveBeenCalled()
  })

  it('envoie les versions acceptees avec la creation, dans la meme requete', async () => {
    // Un appel separe laisserait une fenetre ou le compte existe sans la preuve de
    // l'accord qui l'a autorise.
    const stub = stubFetch({ code: 'lueur-a1b2c3d4-un-deux-trois-quatre-cinq-six' })
    render(<AccountScreen navigate={() => {}} />)

    fireEvent.click(await screen.findByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Créer un compte' }))

    await waitFor(() => expect(stub).toHaveBeenCalled())
    const [url, init] = stub.mock.calls[0] as [string, RequestInit]
    expect(String(url)).toBe('/api/comptes')
    expect(JSON.parse(String(init.body))).toEqual({
      consentements: [
        { document: 'cgu', version: '1.0' },
        { document: 'confidentialite', version: '1.0' },
      ],
    })
  })

  it('annonce l age requis et la façon de retirer son accord', async () => {
    stubFetch({ code: 'lueur-a1b2c3d4-un-deux-trois-quatre-cinq-six' })
    render(<AccountScreen navigate={() => {}} />)

    expect((await screen.findByRole('checkbox')).closest('label')?.textContent).toContain(
      '18 ans ou plus'
    )
    // Le retrait doit etre aussi simple que le consentement (art. 7.3), et l'ecran
    // le dit a l'endroit ou l'accord est donne.
    expect(screen.getByText(/retirer cet accord à tout moment/)).toBeDefined()
  })
})
