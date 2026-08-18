import { describe, expect, it } from 'vitest'
import { countCheckedDays, currentStreak, describeStreak } from '../streak'

describe('currentStreak', () => {
  it('compte les jours consecutifs jusqu a aujourd hui', () => {
    const days = ['2026-08-13', '2026-08-14', '2026-08-15']
    expect(currentStreak(days, '2026-08-15')).toBe(3)
  })

  it('maintient la serie tant que la journee en cours n est pas finie', () => {
    // Point de conception, pas detail d'implementation : quelqu'un qui ouvre
    // l'application le matin sans avoir encore fait son check-in ne doit pas
    // decouvrir que sa serie est « rompue ». Il a toute sa journee.
    const days = ['2026-08-13', '2026-08-14']
    expect(currentStreak(days, '2026-08-15')).toBe(2)
  })

  it('ne compte plus rien passe un jour entier sans check-in', () => {
    const days = ['2026-08-12', '2026-08-13']
    expect(currentStreak(days, '2026-08-15')).toBe(0)
  })

  it('s arrete au premier trou, sans additionner les blocs anterieurs', () => {
    const days = ['2026-08-01', '2026-08-02', '2026-08-14', '2026-08-15']
    expect(currentStreak(days, '2026-08-15')).toBe(2)
  })

  it('traverse un changement de mois', () => {
    const days = ['2026-07-30', '2026-07-31', '2026-08-01']
    expect(currentStreak(days, '2026-08-01')).toBe(3)
  })

  it('rend 0 sans aucun check-in', () => {
    expect(currentStreak([], '2026-08-15')).toBe(0)
  })

  it('tolere des jours desordonnes ou repetes', () => {
    const days = ['2026-08-15', '2026-08-13', '2026-08-14', '2026-08-15']
    expect(currentStreak(days, '2026-08-15')).toBe(3)
  })
})

describe('describeStreak', () => {
  it('n affiche rien quand il n y a pas de serie', () => {
    // Un « 0 jour » pointerait l'absence. L'interface ne montre alors rien.
    expect(describeStreak(0)).toBeNull()
    expect(describeStreak(1)).toBeNull()
  })

  it('formule la serie en positif, sans mention de perte', () => {
    expect(describeStreak(4)).toBe('4 jours de suite')
  })
})

describe('countCheckedDays', () => {
  it('compte les jours distincts d une fenetre, bornes incluses', () => {
    const days = ['2026-08-09', '2026-08-10', '2026-08-15', '2026-08-16']
    expect(countCheckedDays(days, '2026-08-10', '2026-08-15')).toBe(2)
  })

  it('ne compte pas deux fois le meme jour', () => {
    expect(countCheckedDays(['2026-08-10', '2026-08-10'], '2026-08-01', '2026-08-31')).toBe(1)
  })
})
