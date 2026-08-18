/**
 * Serie de jours consecutifs avec check-in.
 *
 * Contrainte de conception, pas de calcul : la serie se formule en positif et ne
 * mentionne jamais une perte. Pas de « tu as perdu ta serie de 12 jours », pas de
 * compteur qui retombe a zero sous les yeux de quelqu'un qui vient justement de
 * revenir apres une mauvaise semaine. Le produit s'adresse a des personnes pour qui
 * la culpabilite est deja le probleme.
 *
 * Consequence directe sur le calcul : une serie qui s'arrete hier reste affichee
 * aujourd'hui. Tant que la journee n'est pas finie, rien n'est « rompu » - la
 * personne a encore toute sa journee pour faire son check-in, et lui annoncer une
 * rupture des le matin serait a la fois faux et punitif.
 */

import { daysBetween, previousDay, type LocalDay } from './local-day'

/**
 * Longueur de la serie en cours, en jours.
 *
 * Rend 0 si le dernier check-in date d'avant-hier ou plus. Aucun appelant ne doit
 * presenter ce 0 comme une perte : c'est une absence de serie, pas un echec.
 */
export function currentStreak(days: readonly LocalDay[], today: LocalDay): number {
  if (days.length === 0) return 0

  const present = new Set(days)

  // Point de depart : aujourd'hui s'il y a un check-in, sinon hier. C'est ce
  // decalage tolere qui evite d'annoncer une rupture avant la fin de la journee.
  let cursor: LocalDay
  if (present.has(today)) {
    cursor = today
  } else if (present.has(previousDay(today))) {
    cursor = previousDay(today)
  } else {
    return 0
  }

  let length = 0
  while (present.has(cursor)) {
    length += 1
    cursor = previousDay(cursor)
  }
  return length
}

/**
 * Formulation affichable de la serie.
 *
 * Rend `null` quand il n'y a rien a celebrer : l'interface n'affiche alors rien du
 * tout, plutot qu'un « 0 jour » qui pointerait l'absence.
 */
export function describeStreak(length: number): string | null {
  if (length <= 1) return null
  return `${length} jours de suite`
}

/** Nombre de jours distincts avec check-in sur une fenetre donnee. */
export function countCheckedDays(days: readonly LocalDay[], from: LocalDay, to: LocalDay): number {
  return new Set(days.filter((day) => daysBetween(from, day) >= 0 && daysBetween(day, to) >= 0))
    .size
}
