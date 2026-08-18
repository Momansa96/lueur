/**
 * Check-ins d'humeur, stockes localement et uniquement localement (D-001).
 *
 * L'unicite quotidienne n'est pas verifiee ici : elle est portee par la cle primaire
 * du magasin, qui est le jour local. Un second check-in le meme jour ecrase le
 * premier au lieu de creer un doublon, quel que soit le chemin d'ecriture.
 */

import { openDatabase, fromRequest, fromTransaction, type OpenOptions } from './database'
import { MOOD_STORE } from './migrations'
import { localDay, type LocalDay } from '../utils/local-day'

/**
 * Cinq niveaux, du plus difficile au plus leger.
 *
 * L'echelle est volontairement muette sur le « bien » et le « mal » : elle decrit
 * une journee, elle ne note pas la personne.
 */
export const MOOD_LEVELS = [1, 2, 3, 4, 5] as const
export type MoodLevel = (typeof MOOD_LEVELS)[number]

export const MOOD_LABELS: Record<MoodLevel, string> = {
  1: 'Très lourde',
  2: 'Difficile',
  3: 'Entre les deux',
  4: 'Plutôt douce',
  5: 'Légère',
}

export type MoodCheckin = {
  /** Jour local `AAAA-MM-JJ`, cle primaire. */
  day: LocalDay
  level: MoodLevel
  /** Instant precis du check-in, conserve pour l'export. */
  recordedAt: string
}

export function isMoodLevel(value: number): value is MoodLevel {
  return MOOD_LEVELS.includes(value as MoodLevel)
}

/**
 * Enregistre le check-in du jour. Le jour est calcule dans le fuseau de l'appareil,
 * jamais en UTC - voir `src/utils/local-day.ts` pour le scenario d'echec.
 */
export async function saveCheckin(
  level: MoodLevel,
  instant: Date = new Date(),
  options?: OpenOptions & { timeZone?: string }
): Promise<MoodCheckin> {
  const checkin: MoodCheckin = {
    day: localDay(instant, options?.timeZone),
    level,
    recordedAt: instant.toISOString(),
  }

  const database = await openDatabase(options)
  try {
    const transaction = database.transaction(MOOD_STORE, 'readwrite')
    transaction.objectStore(MOOD_STORE).put(checkin)
    await fromTransaction(transaction)
    return checkin
  } finally {
    database.close()
  }
}

export async function readCheckin(
  day: LocalDay,
  options?: OpenOptions
): Promise<MoodCheckin | undefined> {
  const database = await openDatabase(options)
  try {
    const transaction = database.transaction(MOOD_STORE, 'readonly')
    return await fromRequest<MoodCheckin | undefined>(transaction.objectStore(MOOD_STORE).get(day))
  } finally {
    database.close()
  }
}

/** Tous les check-ins, du plus ancien au plus recent (ordre naturel des cles). */
export async function readAllCheckins(options?: OpenOptions): Promise<MoodCheckin[]> {
  const database = await openDatabase(options)
  try {
    const transaction = database.transaction(MOOD_STORE, 'readonly')
    return await fromRequest<MoodCheckin[]>(transaction.objectStore(MOOD_STORE).getAll())
  } finally {
    database.close()
  }
}

/** Check-ins compris dans une fenetre de jours, bornes incluses. */
export async function readCheckinsBetween(
  from: LocalDay,
  to: LocalDay,
  options?: OpenOptions
): Promise<MoodCheckin[]> {
  const database = await openDatabase(options)
  try {
    const transaction = database.transaction(MOOD_STORE, 'readonly')
    const range = IDBKeyRange.bound(from, to)
    return await fromRequest<MoodCheckin[]>(transaction.objectStore(MOOD_STORE).getAll(range))
  } finally {
    database.close()
  }
}
