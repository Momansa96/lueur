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

/** Fuseau des structures affichees. Elles sont toutes au Benin. */
export const HELP_TIME_ZONE = 'Africa/Porto-Novo'

/** Jours de la semaine, convention JavaScript : 0 = dimanche. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

export type OpeningWindow = {
  readonly days: readonly Weekday[]
  /** Minutes depuis minuit, dans le fuseau de la structure. */
  readonly fromMinutes: number
  readonly toMinutes: number
}

/** `null` signifie ouvert en permanence : ni jour, ni heure a verifier. */
export type Schedule = readonly OpeningWindow[] | null

type LocalMoment = { readonly weekday: Weekday; readonly minutes: number }

function momentIn(at: Date, timeZone: string): LocalMoment {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      // hourCycle h23 et non hour12: false : certains moteurs rendent « 24 » pour
      // minuit avec le second, ce qui decale tout d'une journee.
      hourCycle: 'h23',
    })
      .formatToParts(at)
      .map((part) => [part.type, part.value])
  ) as Record<string, string>

  // Le jour de la semaine se deduit de la date locale relue en UTC : demander le
  // libelle du jour a Intl rendrait une chaine dependante de la langue.
  const weekday = new Date(
    `${parts['year'] as string}-${parts['month'] as string}-${parts['day'] as string}T00:00:00Z`
  ).getUTCDay() as Weekday

  return { weekday, minutes: Number(parts['hour']) * 60 + Number(parts['minute']) }
}

/**
 * La ressource decroche-t-elle a cet instant ?
 *
 * La borne haute est exclue : a 21 h 00 pile, une ligne annoncee « jusqu'a 21 h »
 * est consideree fermee. Mieux vaut envoyer quelqu'un vers une autre ligne que
 * vers une sonnerie sans reponse.
 */
export function isOpenAt(schedule: Schedule, at: Date, timeZone = HELP_TIME_ZONE): boolean {
  if (schedule === null) return true
  const moment = momentIn(at, timeZone)
  return schedule.some(
    (window) =>
      window.days.includes(moment.weekday) &&
      moment.minutes >= window.fromMinutes &&
      moment.minutes < window.toMinutes
  )
}
