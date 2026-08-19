/**
 * Chaque condition du rappel, une par une.
 *
 * Un rappel se juge sur ce qu'il ne fait pas : il ne revient pas apres avoir ete
 * ecarte, il ne relance pas quelqu'un qui est deja passe, et il ne s'invite pas un
 * jour que la personne n'a pas coche. Les tests portent donc surtout sur les cas
 * ou il doit se taire.
 */

import { describe, expect, it } from 'vitest'
import { shouldRemind, type ReminderContext } from '../reminder'

// Mercredi 19 aout 2026, 20 h 30 a Cotonou.
const MERCREDI_20H30 = new Date('2026-08-19T19:30:00Z')

const base: ReminderContext = {
  enabled: true,
  hour: 20,
  days: [1, 2, 3, 4, 5],
  now: MERCREDI_20H30,
  today: '2026-08-19',
  dismissedDay: null,
  checkedInToday: false,
  timeZone: 'Africa/Porto-Novo',
}

const avec = (surcharge: Partial<ReminderContext>) => shouldRemind({ ...base, ...surcharge })

describe('quand le rappel apparait', () => {
  it('a l heure choisie, un jour coche, sans etre deja passe', () => {
    expect(shouldRemind(base)).toBe(true)
  })

  it('encore trois heures plus tard : l heure est un debut, pas un rendez-vous', () => {
    // Quelqu'un qui ouvre l'application a 23 h alors qu'il avait dit 20 h doit
    // voir son rappel, pas le rater d'un cheveu.
    expect(avec({ now: new Date('2026-08-19T22:00:00Z') })).toBe(true)
  })

  it('le lendemain, apres avoir ete ecarte la veille', () => {
    expect(avec({ dismissedDay: '2026-08-18' })).toBe(true)
  })
})

describe('quand il se tait', () => {
  it('si le reglage est desactive', () => {
    expect(avec({ enabled: false })).toBe(false)
  })

  it('avant l heure choisie', () => {
    // 19 h 30 a Cotonou pour une heure reglee a 20 h.
    expect(avec({ now: new Date('2026-08-19T18:30:00Z') })).toBe(false)
  })

  it('un jour que la personne n a pas coche', () => {
    expect(avec({ days: [0, 6] })).toBe(false)
  })

  it('si la personne est deja passee aujourd hui', () => {
    // Le rappel propose de passer ; relancer quelqu'un qui vient de le faire est
    // la definition d'un rappel qu'on desactive.
    expect(avec({ checkedInToday: true })).toBe(false)
  })

  it('s il a deja ete ecarte aujourd hui', () => {
    expect(avec({ dismissedDay: '2026-08-19' })).toBe(false)
  })
})

describe('fuseau', () => {
  it('suit celui de la personne, pas UTC', () => {
    // 23 h 30 UTC le mardi, soit 00 h 30 le mercredi a Cotonou : la journee a
    // change, et le jour de la semaine avec elle.
    const instant = new Date('2026-08-18T23:30:00Z')
    // Mercredi coche, minuit passe : l'heure de 20 h n'est pas atteinte.
    expect(avec({ now: instant, hour: 0 })).toBe(true)
    // Le meme instant, lu en UTC, serait encore mardi 23 h 30.
    expect(avec({ now: instant, hour: 0, days: [2], timeZone: 'UTC' })).toBe(true)
    expect(avec({ now: instant, hour: 0, days: [2] })).toBe(false)
  })
})
