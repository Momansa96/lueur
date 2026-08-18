/**
 * Suppression de toutes les donnees locales.
 *
 * Il n'y a rien a supprimer ailleurs : aucune de ces donnees n'a quitte l'appareil
 * (D-001). Une fois cet appel termine, elles n'existent plus nulle part.
 *
 * L'appelant doit donc avoir obtenu une confirmation explicite, et ne rien annoncer
 * avant que la promesse ait abouti.
 */

import { DATABASE_NAME } from './database'

export function deleteAllLocalData(name: string = DATABASE_NAME): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name)

    request.onsuccess = () => resolve()
    request.onerror = () =>
      reject(request.error ?? new Error(`Suppression de la base ${name} refusee`))

    // La suppression reste en attente tant qu'un autre onglet garde la base ouverte.
    // Le signaler plutot que laisser la promesse pendre indefiniment : sinon
    // l'interface reste figee sur « suppression en cours » sans jamais aboutir.
    request.onblocked = () =>
      reject(
        new Error('LUEUR_SUPPRESSION_BLOQUEE : ferme les autres onglets de Lueur, puis recommence')
      )
  })
}
