/**
 * La regle de saturation, sans base.
 *
 * Ce qui est teste : les deux seuils declenchent independamment. Vingt elements
 * frais sont tenables une soiree ; un seul signal de crise vieux de deux jours ne
 * l'est pas, et c'est le cas que la moyenne d'une file cacherait.
 */

import { describe, expect, it } from 'vitest'
import { MAX_OLDEST_HOURS, MAX_OPEN_ITEMS, assessSaturation } from '../saturation'

const now = new Date('2026-08-19T12:00:00.000Z')
const ilYA = (heures: number) => new Date(now.getTime() - heures * 3_600_000)

describe('regle de saturation', () => {
  it('ne se declenche pas sur une file vide', () => {
    expect(assessSaturation([], now)).toEqual({ open: 0, oldestHours: 0, saturated: false })
  })

  it('se declenche sur le volume', () => {
    const fraiche = Array.from({ length: MAX_OPEN_ITEMS }, () => ilYA(0.5))
    expect(assessSaturation(fraiche, now).saturated).toBe(false)
    expect(assessSaturation([...fraiche, ilYA(0.5)], now).saturated).toBe(true)
  })

  it('se declenche sur l anciennete, meme avec un seul element', () => {
    expect(assessSaturation([ilYA(MAX_OLDEST_HOURS)], now).saturated).toBe(false)
    expect(assessSaturation([ilYA(MAX_OLDEST_HOURS + 1)], now).saturated).toBe(true)
  })

  it('mesure le plus ancien, pas le dernier arrive', () => {
    // Une file ou tout est frais sauf une ligne oubliee : c'est exactement la
    // situation qu'une moyenne rendrait invisible.
    const etat = assessSaturation([ilYA(0.1), ilYA(48), ilYA(0.2)], now)
    expect(Math.round(etat.oldestHours)).toBe(48)
    expect(etat.saturated).toBe(true)
  })
})
