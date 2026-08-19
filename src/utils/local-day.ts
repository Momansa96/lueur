/**
 * Le « jour » du produit, calcule dans le fuseau de l'appareil.
 *
 * Rien ici n'utilise UTC, et c'est le point important. Un check-in a 23 h 50 et un
 * autre a 00 h 10 sont deux jours distincts pour la personne qui les vit ; calcules
 * en UTC depuis Cotonou (UTC+1), ils tombent dans la meme journee et le second est
 * refuse comme doublon. La personne voit alors son check-in disparaitre sans
 * explication, une nuit ou elle a justement fait l'effort de revenir.
 *
 * Le jour est represente par une chaine `AAAA-MM-JJ`. Ce choix n'est pas cosmetique :
 * c'est la cle primaire du magasin des check-ins, ce qui rend l'unicite quotidienne
 * structurelle plutot que dependante d'une verification qu'on pourrait oublier sur
 * un chemin d'ecriture.
 */

/** Un jour calendaire, au format `AAAA-MM-JJ`. */
export type LocalDay = string

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

/**
 * Jour calendaire d'un instant, dans le fuseau donne (celui de l'appareil par defaut).
 *
 * Le fuseau est un parametre explicite pour que les tests puissent le fixer : une
 * logique de date qu'on ne peut tester que dans le fuseau de la machine de
 * developpement n'est pas testee du tout.
 */
export function localDay(instant: Date, timeZone: string = deviceTimeZone()): LocalDay {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant)

  const find = (type: Intl.DateTimeFormatPartTypes): string => {
    const part = parts.find((candidate) => candidate.type === type)
    if (part === undefined) {
      throw new Error(`Composante de date ${type} absente pour le fuseau ${timeZone}`)
    }
    return part.value
  }

  return `${find('year')}-${find('month')}-${find('day')}`
}

export function isLocalDay(value: string): value is LocalDay {
  return DAY_PATTERN.test(value)
}

/**
 * Jour precedent, en arithmetique calendaire pure.
 *
 * `Date.UTC` sert ici de calendrier, pas de fuseau : on manipule une date deja
 * resolue en jour local, jamais un instant. Passer par un fuseau reintroduirait
 * exactement le decalage qu'on vient d'eliminer.
 */
export function previousDay(day: LocalDay): LocalDay {
  const [year, month, date] = splitDay(day)
  const shifted = new Date(Date.UTC(year, month - 1, date - 1))
  return toDayString(shifted)
}

export function nextDay(day: LocalDay): LocalDay {
  const [year, month, date] = splitDay(day)
  const shifted = new Date(Date.UTC(year, month - 1, date + 1))
  return toDayString(shifted)
}

/** Nombre de jours entre deux jours calendaires, `to` - `from`. */
export function daysBetween(from: LocalDay, to: LocalDay): number {
  const [fromYear, fromMonth, fromDate] = splitDay(from)
  const [toYear, toMonth, toDate] = splitDay(to)
  const milliseconds =
    Date.UTC(toYear, toMonth - 1, toDate) - Date.UTC(fromYear, fromMonth - 1, fromDate)
  return Math.round(milliseconds / 86_400_000)
}

/** Les `count` derniers jours, du plus ancien au plus recent, `last` inclus. */
export function lastDays(last: LocalDay, count: number): LocalDay[] {
  const days: LocalDay[] = []
  let cursor = last
  for (let index = 0; index < count; index += 1) {
    days.unshift(cursor)
    cursor = previousDay(cursor)
  }
  return days
}

function splitDay(day: LocalDay): [number, number, number] {
  if (!isLocalDay(day)) {
    throw new Error(`Jour local invalide : ${day}`)
  }
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  return [year, month, date]
}

function toDayString(date: Date): LocalDay {
  const year = String(date.getUTCFullYear()).padStart(4, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
