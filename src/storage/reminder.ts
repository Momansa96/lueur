/**
 * Memoire du rappel : le jour ou il a ete ecarte.
 *
 * Un seul jour est conserve, pas un historique. Savoir quand quelqu'un a ecarte
 * un rappel, jour apres jour, serait une trace de ses absences - exactement le
 * genre de donnee qu'un produit destine a des personnes vulnerables n'a aucune
 * raison de garder, meme en local.
 */

import { readPreference, writePreference } from './preferences'
import type { OpenOptions } from './database'
import { isLocalDay, type LocalDay } from '../utils/local-day'

const DISMISSED_KEY = 'reminder.dismissedDay'

export async function readReminderDismissal(options?: OpenOptions): Promise<LocalDay | null> {
  const stored = await readPreference<unknown>(DISMISSED_KEY, options)
  // Une valeur illisible vaut « jamais ecarte » : au pire on represente un rappel,
  // ce qui est sans gravite - alors qu'une valeur acceptee au hasard pourrait le
  // supprimer pour toujours.
  return typeof stored === 'string' && isLocalDay(stored) ? stored : null
}

export async function writeReminderDismissal(day: LocalDay, options?: OpenOptions): Promise<void> {
  await writePreference(DISMISSED_KEY, day, options)
}
