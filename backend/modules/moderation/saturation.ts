/**
 * Regle de saturation de la moderation (D-005).
 *
 * Ecrite a froid, avant d'en avoir besoin. Une regle ecrite sous pression est une
 * regle qu'on n'applique pas : le jour ou la file deborde, la tentation est de se
 * dire « encore un effort » plutot que de fermer la porte, et la file ne redescend
 * jamais.
 *
 * Ce module ne fait que constater. Ce qu'on en fait - suspendre les nouvelles
 * inscriptions - est une decision de personne, pas d'automate : couper les
 * inscriptions tout seul un dimanche soir sur un pic passager coute plus que
 * l'attendre.
 */

/** Au-dela, la file n'est plus tenable par une personne seule. */
export const MAX_OPEN_ITEMS = 20

/** Un signal de crise vieux d'un jour n'a plus d'objet. */
export const MAX_OLDEST_HOURS = 24

export type Saturation = {
  readonly open: number
  /** Age du plus ancien element ouvert, en heures. Zero si la file est vide. */
  readonly oldestHours: number
  readonly saturated: boolean
}

export function assessSaturation(openedAt: readonly Date[], now: Date): Saturation {
  const oldest = openedAt.reduce<number>(
    (highest, date) => Math.max(highest, now.getTime() - date.getTime()),
    0
  )
  const oldestHours = oldest / 3_600_000

  return {
    open: openedAt.length,
    oldestHours,
    // L'un OU l'autre : vingt elements frais sont tenables une soiree, un seul
    // signal de crise vieux de deux jours ne l'est pas.
    saturated: openedAt.length > MAX_OPEN_ITEMS || oldestHours > MAX_OLDEST_HOURS,
  }
}
