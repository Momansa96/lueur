/**
 * Ce que la personne voit reellement, a une heure donnee.
 *
 * Le test de la fonction d'ouverture prouve le calcul ; celui-ci prouve que
 * l'ecran s'en sert. Les deux sont necessaires : un composant qui afficherait
 * « ouvert » en dur passerait le premier sans probleme.
 */

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HelpResources } from '../HelpResources'

// Mercredi 19 aout 2026, 19 h 30 a Cotonou.
const enSemaineLeSoir = new Date('2026-08-19T18:30:00Z')
// Dimanche 3 h du matin : l'heure ou le garde-fou servira le plus.
const laNuitDuDimanche = new Date('2026-08-23T02:00:00Z')

describe('ressources d aide', () => {
  it('rend les numeros appelables', () => {
    render(<HelpResources now={enSemaineLeSoir} />)
    // getAttribute plutot que jest-dom : une dependance pour une assertion se
    // remplace par cette assertion.
    expect(screen.getByRole('link', { name: '01 55 01 44 07' }).getAttribute('href')).toBe(
      'tel:+2290155014407'
    )
    expect(screen.getByRole('link', { name: '01 40 61 28 62' }).getAttribute('href')).toBe(
      'tel:+2290140612862'
    )
  })

  it('dit qu une ligne permanente repond, y compris a 3 h du matin un dimanche', () => {
    render(<HelpResources now={laNuitDuDimanche} />)
    expect(screen.getAllByText('Quelqu\u2019un répond maintenant.')).toHaveLength(1)
    expect(screen.queryByText('Fermé à cette heure-ci.')).toBeNull()
  })

  it('affiche les horaires, meme quand la ressource est ouverte', () => {
    // Quelqu'un peut vouloir noter l'horaire pour demain plutot qu'appeler tout
    // de suite ; l'information ne doit pas dependre de l'heure a laquelle on
    // regarde.
    render(<HelpResources now={enSemaineLeSoir} />)
    expect(screen.getByText('Jour et nuit, tous les jours.')).toBeTruthy()
  })

  it('n affiche aucune ressource qui n a pas ete composee', () => {
    // Garde-fou volontairement grossier : si la ligne 7344 revient dans la liste
    // sans que ce test soit mis a jour, c'est qu'on l'a ajoutee sans passer par
    // la note de verification.
    render(<HelpResources now={enSemaineLeSoir} />)
    expect(screen.queryByText('7344')).toBeNull()
  })
})
