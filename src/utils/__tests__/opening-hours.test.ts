/**
 * Les heures d'ouverture d'une ressource d'aide.
 *
 * Ce qui est teste ici n'est pas « la fonction compare deux nombres » mais les
 * deux erreurs qui enverraient quelqu'un vers une sonnerie sans reponse : le
 * fuseau, et les bornes.
 */

import { describe, expect, it } from 'vitest'
import { HELP_TIME_ZONE, isOpenAt, type Schedule } from '../opening-hours'

/**
 * Horaires d'essai : ceux annonces par la ligne 7344, qui n'est pas encore
 * affichee dans l'application faute d'avoir ete composee. Ils servent ici de cas
 * realiste - deux fenetres, dont une plus courte le samedi - parce qu'une
 * ressource permanente ne teste aucune des deux bornes.
 */
const LIGNE: Schedule = [
  { days: [1, 2, 3, 4, 5], fromMinutes: 9 * 60, toMinutes: 21 * 60 },
  { days: [6], fromMinutes: 9 * 60, toMinutes: 17 * 60 },
]

// Le Benin est a UTC+1 toute l'annee : 08:00 UTC = 09:00 a Cotonou.
const aCotonou = (iso: string) => new Date(iso)

describe('ouverture permanente', () => {
  it('ne verifie ni le jour ni l heure', () => {
    // Dimanche, 3 h du matin : c'est precisement le moment ou le garde-fou sert.
    expect(isOpenAt(null, aCotonou('2026-08-23T02:00:00Z'))).toBe(true)
  })
})

describe('horaires en semaine', () => {
  it('ouvre a l heure dite, dans le fuseau de la structure', () => {
    // Mercredi 08 h 59 puis 09 h 00, heure de Cotonou.
    expect(isOpenAt(LIGNE, aCotonou('2026-08-19T07:59:00Z'))).toBe(false)
    expect(isOpenAt(LIGNE, aCotonou('2026-08-19T08:00:00Z'))).toBe(true)
  })

  it('ferme a la borne haute, pas une minute apres', () => {
    // A 21 h 00 pile, une ligne annoncee « jusqu'a 21 h » est fermee : mieux vaut
    // renvoyer vers une autre ligne que vers une sonnerie.
    expect(isOpenAt(LIGNE, aCotonou('2026-08-19T19:59:00Z'))).toBe(true)
    expect(isOpenAt(LIGNE, aCotonou('2026-08-19T20:00:00Z'))).toBe(false)
  })
})

describe('week-end', () => {
  it('applique l horaire plus court du samedi', () => {
    // Samedi 16 h 59 puis 17 h 00, heure de Cotonou.
    expect(isOpenAt(LIGNE, aCotonou('2026-08-22T15:59:00Z'))).toBe(true)
    expect(isOpenAt(LIGNE, aCotonou('2026-08-22T16:00:00Z'))).toBe(false)
  })

  it('reste ferme le dimanche, meme en pleine journee', () => {
    expect(isOpenAt(LIGNE, aCotonou('2026-08-23T13:00:00Z'))).toBe(false)
  })
})

describe('fuseau de la structure et fuseau de l appareil', () => {
  it('ne suit pas le fuseau de celui qui regarde', () => {
    // 20 h 30 a Paris un mercredi, soit 19 h 30 a Cotonou : la ligne repond
    // encore. Calculer dans le fuseau de l'appareil afficherait « ferme » a
    // quelqu'un qui aurait eu quelqu'un au bout du fil.
    const instant = aCotonou('2026-08-19T18:30:00Z')
    expect(isOpenAt(LIGNE, instant, HELP_TIME_ZONE)).toBe(true)
    expect(isOpenAt(LIGNE, instant, 'Pacific/Auckland')).toBe(false)
  })

  it('gere minuit sans decaler d une journee', () => {
    // Minuit passe pour « 24 h » sur certains moteurs, ce qui ferait basculer le
    // jour de la semaine et ouvrirait une ligne fermee.
    expect(isOpenAt(LIGNE, aCotonou('2026-08-18T23:30:00Z'))).toBe(false)
  })
})
