/**
 * Ouverture de la base locale et execution des migrations.
 *
 * Aucun ecran n'ouvre la base directement : tout passe par `src/storage/`. Cette
 * contrainte est ce qui rend possible de changer le schema sans relire chaque
 * ecran, et de tester les migrations pour ce qu'elles sont.
 */

import { MIGRATIONS, SCHEMA_VERSION, migrationsToApply, type Migration } from './migrations'

export const DATABASE_NAME = 'lueur'

export type OpenOptions = {
  name?: string
  version?: number
  migrations?: readonly Migration[]
}

/**
 * Ouvre la base et applique les migrations manquantes.
 *
 * Toute erreur remonte : une migration qui echoue laisse la base dans un etat
 * inconnu, et un demarrage silencieux sur un schema incomplet corromprait les
 * ecritures suivantes. Echouer bruyamment est ici le comportement sur.
 */
export function openDatabase(options: OpenOptions = {}): Promise<IDBDatabase> {
  const name = options.name ?? DATABASE_NAME
  const migrations = options.migrations ?? MIGRATIONS
  const version =
    options.version ??
    (migrations === MIGRATIONS
      ? SCHEMA_VERSION
      : migrations.reduce((highest, migration) => Math.max(highest, migration.version), 0))

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version)

    request.onupgradeneeded = (event) => {
      const database = request.result
      const transaction = request.transaction
      if (transaction === null) {
        reject(new Error("Transaction de migration absente pendant l'ouverture de la base"))
        return
      }

      const pending = migrationsToApply(event.oldVersion, version, migrations)
      for (const migration of pending) {
        try {
          migration.apply(database, transaction)
        } catch (cause) {
          // Motif stable et greppable : c'est le seul signal exploitable dont on
          // dispose sur un appareil qu'on ne peut pas inspecter a distance.
          const failure = new Error(
            `LUEUR_MIGRATION_ECHEC v${migration.version} (${migration.label})`,
            { cause }
          )
          transaction.abort()
          reject(failure)
          return
        }
      }
    }

    request.onsuccess = () => {
      const database = request.result
      // Une autre session qui demande une version superieure reste bloquee tant que
      // celle-ci tient la base ouverte. Fermer ici evite de figer l'onglet suivant.
      database.onversionchange = () => database.close()
      resolve(database)
    }

    request.onerror = () => reject(request.error ?? new Error(`Ouverture de ${name} refusee`))
    request.onblocked = () =>
      reject(new Error(`LUEUR_MIGRATION_BLOQUEE ${name} : un autre onglet garde la base ouverte`))
  })
}

/** Enveloppe une requete IndexedDB dans une promesse, sans avaler l'erreur. */
export function fromRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Requete IndexedDB en echec'))
  })
}

/** Attend la fin effective de la transaction, pas seulement celle de la requete. */
export function fromTransaction(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('Transaction annulee'))
    transaction.onerror = () => reject(transaction.error ?? new Error('Transaction en echec'))
  })
}
