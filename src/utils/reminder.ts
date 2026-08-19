/**
 * Faut-il proposer de passer, maintenant ?
 *
 * **Ce rappel n'est pas une notification.** Il ne se declenche qu'a l'ouverture de
 * l'application : c'est le mecanisme retenu pour le MVP (§5.2 de la revue), parce
 * qu'il fonctionne partout - y compris sur iOS non installe, ou le Web Push est
 * inaccessible. Sa limite est donc structurelle et assumee : quelqu'un qui n'ouvre
 * pas Lueur ne verra jamais rien. Il marque le moment choisi, il ne le provoque
 * pas.
 *
 * Fonction pure, pour que chaque condition soit eprouvee sans base ni horloge : la
 * moitie des defauts de ce genre de code vient d'une condition qu'on croyait
 * couverte.
 */

import { zonedMoment, type Weekday } from './zoned-moment'
import { deviceTimeZone, type LocalDay } from './local-day'

export type ReminderContext = {
  readonly enabled: boolean
  /** Heure choisie, 0 a 23, dans le fuseau de la personne. */
  readonly hour: number
  readonly days: readonly Weekday[]
  readonly now: Date
  /** Jour courant, deja calcule par l'appelant. */
  readonly today: LocalDay
  /** Jour ou le rappel a ete ecarte, s'il l'a ete. */
  readonly dismissedDay: LocalDay | null
  /** La personne est-elle deja passee aujourd'hui ? */
  readonly checkedInToday: boolean
  readonly timeZone?: string
}

export function shouldRemind(context: ReminderContext): boolean {
  if (!context.enabled) return false
  if (context.checkedInToday) return false
  // Ecarte aujourd'hui : on ne represente pas le meme rappel a chaque ouverture.
  // La comparaison porte sur le jour, pas sur un horodatage - a minuit, le rappel
  // du lendemain doit pouvoir apparaitre.
  if (context.dismissedDay === context.today) return false

  const moment = zonedMoment(context.now, context.timeZone ?? deviceTimeZone())
  if (!context.days.includes(moment.weekday)) return false

  // L'heure choisie est un debut, pas un rendez-vous : quelqu'un qui ouvre
  // l'application a 23 h alors qu'il avait dit 20 h doit voir son rappel, pas le
  // rater d'un cheveu.
  return moment.minutes >= context.hour * 60
}
