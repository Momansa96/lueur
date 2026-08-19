/**
 * Jour de la semaine et heure d'un instant, dans un fuseau donne.
 *
 * Extrait le jour ou deux besoins ont eu la meme brique pour deux fuseaux
 * differents : les horaires d'une structure d'aide, lus dans le fuseau de la
 * structure, et le rappel, lu dans celui de l'appareil. Deux implementations
 * auraient diverge sur le meme piege - `hour12: false` rend « 24 » pour minuit
 * sur certains moteurs, ce qui decale le jour de la semaine d'une journee
 * entiere.
 */

/** Jours de la semaine, convention JavaScript : 0 = dimanche. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

export type ZonedMoment = {
  readonly weekday: Weekday
  /** Minutes depuis minuit, dans le fuseau demande. */
  readonly minutes: number
}

export function zonedMoment(at: Date, timeZone: string): ZonedMoment {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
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
