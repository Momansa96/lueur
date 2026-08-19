/**
 * Journal prive, stocke localement et uniquement localement (D-001).
 *
 * Le nombre d'entrees n'est pas limite. La longueur d'une entree l'est, et cette
 * limite est verifiee ici et non seulement dans le champ de saisie : un ecran peut
 * changer, la couche de stockage reste le dernier point de controle avant l'ecriture.
 */

import { openDatabase, fromRequest, fromTransaction, type OpenOptions } from './database'
import { JOURNAL_STORE, JOURNAL_CREATED_AT_INDEX } from './migrations'

/**
 * Limite de longueur d'une entree.
 *
 * Elle n'existe pas pour rationner mais pour garder les entrees relisables et les
 * ecritures rapides sur un appareil modeste. Elle est large : quelqu'un qui ecrit
 * beaucoup une nuit difficile ne doit pas se heurter a un mur.
 */
export const JOURNAL_MAX_LENGTH = 4000

export type JournalEntry = {
  id: string
  /** Prompt qui a ouvert l'entree. Conserve : il fait partie du sens du texte. */
  prompt: string
  text: string
  createdAt: string
}

export class JournalEntryTooLongError extends Error {
  readonly length: number

  constructor(length: number) {
    super(`Entree de ${length} caracteres, maximum ${JOURNAL_MAX_LENGTH}`)
    this.name = 'JournalEntryTooLongError'
    this.length = length
  }
}

export class JournalEntryEmptyError extends Error {
  constructor() {
    super('Entree vide')
    this.name = 'JournalEntryEmptyError'
  }
}

export async function saveEntry(
  input: { prompt: string; text: string },
  instant: Date = new Date(),
  options?: OpenOptions
): Promise<JournalEntry> {
  const text = input.text.trim()
  if (text.length === 0) throw new JournalEntryEmptyError()
  if (text.length > JOURNAL_MAX_LENGTH) throw new JournalEntryTooLongError(text.length)

  const entry: JournalEntry = {
    id: crypto.randomUUID(),
    prompt: input.prompt,
    text,
    createdAt: instant.toISOString(),
  }

  const database = await openDatabase(options)
  try {
    const transaction = database.transaction(JOURNAL_STORE, 'readwrite')
    transaction.objectStore(JOURNAL_STORE).put(entry)
    await fromTransaction(transaction)
    return entry
  } finally {
    database.close()
  }
}

/** Entrees du journal, de la plus recente a la plus ancienne. */
export async function readEntries(
  options?: OpenOptions & { limit?: number }
): Promise<JournalEntry[]> {
  const database = await openDatabase(options)
  try {
    const transaction = database.transaction(JOURNAL_STORE, 'readonly')
    const index = transaction.objectStore(JOURNAL_STORE).index(JOURNAL_CREATED_AT_INDEX)
    const entries = await readCursorDescending(index, options?.limit)
    return entries
  } finally {
    database.close()
  }
}

export async function deleteEntry(id: string, options?: OpenOptions): Promise<void> {
  const database = await openDatabase(options)
  try {
    const transaction = database.transaction(JOURNAL_STORE, 'readwrite')
    transaction.objectStore(JOURNAL_STORE).delete(id)
    await fromTransaction(transaction)
  } finally {
    database.close()
  }
}

export async function countEntries(options?: OpenOptions): Promise<number> {
  const database = await openDatabase(options)
  try {
    const transaction = database.transaction(JOURNAL_STORE, 'readonly')
    return await fromRequest<number>(transaction.objectStore(JOURNAL_STORE).count())
  } finally {
    database.close()
  }
}

/**
 * Parcours a rebours par curseur plutot que `getAll` puis tri.
 *
 * A deux ans d'usage quotidien, `getAll` chargerait tout l'historique en memoire
 * pour n'en afficher que les premieres entrees. Le curseur s'arrete a la limite.
 */
function readCursorDescending(index: IDBIndex, limit?: number): Promise<JournalEntry[]> {
  return new Promise((resolve, reject) => {
    const entries: JournalEntry[] = []
    const request = index.openCursor(null, 'prev')

    request.onsuccess = () => {
      const cursor = request.result
      if (cursor === null) {
        resolve(entries)
        return
      }
      entries.push(cursor.value as JournalEntry)
      if (limit !== undefined && entries.length >= limit) {
        resolve(entries)
        return
      }
      cursor.continue()
    }

    request.onerror = () => reject(request.error ?? new Error('Lecture du journal en echec'))
  })
}
