/**
 * Heures d'ouverture d'une ressource d'aide.
 *
 * **Le fuseau n'est pas celui de l'appareil**, contrairement au reste de la
 * logique de date du produit (`local-day.ts`). Un check-in appartient au jour de
 * la personne ; les horaires d'un standard appartiennent a l'horloge du standard.
 * Une personne qui ouvre l'application depuis Paris a 21 h 30 verrait « ferme »
 * alors qu'il est 20 h 30 a Cotonou et que la ligne repond. L'erreur inverse est
 * pire encore : afficher « ouvert » sur une ligne qui ne decrochera pas.
 *
 * Le Benin est a UTC+1 toute l'annee, sans heure d'ete. Le fuseau est malgre tout
 * nomme plutot qu'ecrit en decalage fixe : le jour ou une regle change, c'est la
 * base de fuseaux qui le sait, pas ce fichier.
 */

import { zonedMoment, type Weekday } from './zoned-moment'

export type { Weekday }

/** Fuseau des structures affichees. Elles sont toutes au Benin. */
export const HELP_TIME_ZONE = 'Africa/Porto-Novo'

export type OpeningWindow = {
  readonly days: readonly Weekday[]
  /** Minutes depuis minuit, dans le fuseau de la structure. */
  readonly fromMinutes: number
  readonly toMinutes: number
}

/** `null` signifie ouvert en permanence : ni jour, ni heure a verifier. */
export type Schedule = readonly OpeningWindow[] | null

/**
 * La ressource decroche-t-elle a cet instant ?
 *
 * La borne haute est exclue : a 21 h 00 pile, une ligne annoncee « jusqu'a 21 h »
 * est consideree fermee. Mieux vaut envoyer quelqu'un vers une autre ligne que
 * vers une sonnerie sans reponse.
 */
export function isOpenAt(schedule: Schedule, at: Date, timeZone = HELP_TIME_ZONE): boolean {
  if (schedule === null) return true
  const moment = zonedMoment(at, timeZone)
  return schedule.some(
    (window) =>
      window.days.includes(moment.weekday) &&
      moment.minutes >= window.fromMinutes &&
      moment.minutes < window.toMinutes
  )
}
