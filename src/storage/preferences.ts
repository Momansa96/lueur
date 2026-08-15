/**
 * Preferences locales : le premier magasin de la base, et le support du livrable
 * verifiable du jalon 0 - ecrire une valeur, la relire apres redemarrage.
 */

import { openDatabase, fromRequest, fromTransaction, type OpenOptions } from './database'
import { PREFERENCES_STORE } from './migrations'

type PreferenceRecord = {
  key: string
  value: unknown
}

/**
 * Lit une preference. Renvoie `undefined` si elle n'a jamais ete ecrite - ce qui
 * doit rester distinguable d'une valeur ecrite puis videe.
 */
export async function readPreference<T>(
  key: string,
  options?: OpenOptions
): Promise<T | undefined> {
  const database = await openDatabase(options)
  try {
    const transaction = database.transaction(PREFERENCES_STORE, 'readonly')
    const record = await fromRequest<PreferenceRecord | undefined>(
      transaction.objectStore(PREFERENCES_STORE).get(key)
    )
    return record?.value as T | undefined
  } finally {
    database.close()
  }
}

/**
 * Ecrit une preference et n'aboutit qu'une fois la transaction reellement validee.
 *
 * Attendre la transaction et non la requete n'est pas une precaution de style :
 * une requete peut reussir dans une transaction qui sera ensuite annulee. Confirmer
 * a l'utilisateur sur la foi de la requete afficherait un succes pour une donnee
 * jamais ecrite.
 */
export async function writePreference(
  key: string,
  value: unknown,
  options?: OpenOptions
): Promise<void> {
  const database = await openDatabase(options)
  try {
    const transaction = database.transaction(PREFERENCES_STORE, 'readwrite')
    transaction.objectStore(PREFERENCES_STORE).put({ key, value } satisfies PreferenceRecord)
    await fromTransaction(transaction)
  } finally {
    database.close()
  }
}
