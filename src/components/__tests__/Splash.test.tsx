/**
 * Ce que l'allumage doit garantir : qu'elle s'en va.
 *
 * Un voile plein ecran qui reste est une application morte au demarrage - le pire
 * defaut possible pour un ecran dont le role est de couvrir le demarrage. C'est
 * pour ca que le demontage tient a des minuteries et non a la fin des animations,
 * et c'est ce que ces tests eprouvent.
 */

import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RING_ARC } from '../Logo'
import { Splash } from '../Splash'

/** Un matchMedia qui repond ce qu'on veut : jsdom n'en fournit aucun. */
function stubReducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

describe('allumage', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('montre la marque, puis se retire', () => {
    const { container } = render(<Splash />)

    expect(container.querySelector('.splash')).not.toBeNull()

    // Encore la a 900 ms : sans cette assertion, le test suivant passerait meme si
    // l'allumage s'effacait immediatement pour tout le monde.
    act(() => {
      vi.advanceTimersByTime(900)
    })
    expect(container.querySelector('.splash')).not.toBeNull()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(container.querySelector('.splash')).toBeNull()
  })

  it('se retire plus tot quand le mouvement est refuse', () => {
    stubReducedMotion(true)
    const { container } = render(<Splash />)

    act(() => {
      vi.advanceTimersByTime(900)
    })
    expect(container.querySelector('.splash')).toBeNull()
  })

  /*
   * Le couplage que l'animation impose au dessin.
   *
   * Splash.css anime les arcs et le point separement, par leur place dans le SVG.
   * Si le logo changeait de structure, l'allumage n'animerait plus rien et
   * personne ne le verrait avant de la regarder tourner. Ce test tombe a la place.
   */
  it('expose les deux parties du logo que l animation vise', () => {
    const { container } = render(<Splash />)

    expect(container.querySelector('.splash__mark .logo g circle')).not.toBeNull()
    expect(container.querySelector('.splash__mark .logo > circle')).not.toBeNull()

    // Le tiers de tour arrive bien jusqu'a la feuille de style. Sans lui, le
    // `stroke-dashoffset` de depart serait invalide : les arcs apparaitraient sans
    // glisser, ce qui se verrait a l'oeil et par aucun test.
    const splash = container.querySelector('.splash') as HTMLElement
    expect(splash.style.getPropertyValue('--splash-arc')).toBe(`${RING_ARC}px`)
  })
})
