import { describe, expect, it } from 'vitest'
import { daysBetween, lastDays, localDay, nextDay, previousDay } from '../local-day'

/*
 * Le scenario que ces tests protegent est celui du plan de developpement : un
 * check-in a 23 h 50 puis un autre a 00 h 10 doivent compter pour deux jours
 * distincts. Le fuseau de reference est celui de la cible, Cotonou (UTC+1).
 */

const COTONOU = 'Africa/Porto-Novo'

/** 15 aout 2026, 23 h 50 a Cotonou -> 22 h 50 UTC le meme jour. */
const LATE_EVENING = new Date('2026-08-15T22:50:00.000Z')
/** 16 aout 2026, 00 h 10 a Cotonou -> 23 h 10 UTC la veille. */
const JUST_AFTER_MIDNIGHT = new Date('2026-08-15T23:10:00.000Z')

describe('localDay', () => {
  it('compte 23 h 50 et 00 h 10 comme deux jours distincts dans le fuseau de l appareil', () => {
    expect(localDay(LATE_EVENING, COTONOU)).toBe('2026-08-15')
    expect(localDay(JUST_AFTER_MIDNIGHT, COTONOU)).toBe('2026-08-16')
  })

  it('tombe si la logique raisonne en UTC : les deux instants y sont le meme jour', () => {
    // Ce test ne verifie pas le code de production, il verifie que le test
    // precedent discrimine. Un calcul en UTC - la faute exacte que l'on cherche a
    // empecher - rendrait les deux instants identiques et ferait passer un
    // check-in legitime pour un doublon.
    const naiveUtc = (instant: Date) => instant.toISOString().slice(0, 10)

    expect(naiveUtc(LATE_EVENING)).toBe(naiveUtc(JUST_AFTER_MIDNIGHT))
    expect(localDay(LATE_EVENING, COTONOU)).not.toBe(localDay(JUST_AFTER_MIDNIGHT, COTONOU))
  })

  it('donne des jours differents pour le meme instant selon le fuseau', () => {
    // Une personne qui voyage ne doit pas voir son historique se reorganiser :
    // le jour suit l'appareil, ce qui est le comportement vecu.
    const instant = new Date('2026-08-15T23:10:00.000Z')
    expect(localDay(instant, COTONOU)).toBe('2026-08-16')
    expect(localDay(instant, 'America/Los_Angeles')).toBe('2026-08-15')
  })

  it('gere un fuseau en avance de plus de douze heures', () => {
    const instant = new Date('2026-08-15T12:00:00.000Z')
    expect(localDay(instant, 'Pacific/Kiritimati')).toBe('2026-08-16')
  })
})

describe('arithmetique calendaire', () => {
  it('traverse un changement de mois', () => {
    expect(previousDay('2026-09-01')).toBe('2026-08-31')
    expect(nextDay('2026-08-31')).toBe('2026-09-01')
  })

  it('traverse un changement d annee', () => {
    expect(previousDay('2027-01-01')).toBe('2026-12-31')
    expect(nextDay('2026-12-31')).toBe('2027-01-01')
  })

  it('gere le 29 fevrier d une annee bissextile', () => {
    expect(nextDay('2028-02-28')).toBe('2028-02-29')
    expect(previousDay('2028-03-01')).toBe('2028-02-29')
  })

  it('ne decale pas les jours autour d un passage a l heure d ete', () => {
    // Le Benin ne change pas d'heure, mais l'application peut tourner ailleurs.
    // Une arithmetique par ajout de 86 400 000 ms sur un instant local sauterait
    // ou repeterait un jour lors du basculement : celle-ci est purement calendaire.
    expect(nextDay('2026-03-28')).toBe('2026-03-29')
    expect(nextDay('2026-03-29')).toBe('2026-03-30')
    expect(previousDay('2026-10-25')).toBe('2026-10-24')
  })

  it('compte les jours ecoules entre deux dates', () => {
    expect(daysBetween('2026-08-15', '2026-08-16')).toBe(1)
    expect(daysBetween('2026-08-15', '2026-08-15')).toBe(0)
    expect(daysBetween('2026-08-16', '2026-08-15')).toBe(-1)
    expect(daysBetween('2026-08-31', '2026-09-01')).toBe(1)
  })

  it('refuse une chaine qui n est pas un jour', () => {
    expect(() => previousDay('15/08/2026')).toThrow(/Jour local invalide/)
  })
})

describe('lastDays', () => {
  it('rend la fenetre demandee, du plus ancien au plus recent', () => {
    expect(lastDays('2026-08-16', 3)).toEqual(['2026-08-14', '2026-08-15', '2026-08-16'])
  })

  it('traverse un debut de mois sans trou', () => {
    expect(lastDays('2026-09-01', 3)).toEqual(['2026-08-30', '2026-08-31', '2026-09-01'])
  })
})
