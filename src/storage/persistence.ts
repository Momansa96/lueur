/**
 * Demande de stockage persistant.
 *
 * Enjeu, detaille dans D-001 : WebKit efface l'integralite du stockage inscriptible
 * par script apres sept jours sans interaction avec le site. Ne pas ouvrir Lueur
 * pendant une mauvaise semaine est le cas nominal du public vise, pas un cas limite.
 *
 * `navigator.storage.persist()` est honore par Chrome/Android et met la base a
 * l'abri de l'eviction sous pression disque. **Il ne dispense pas de l'installation
 * sur iOS** : Safari n'accorde pas la persistance de la meme facon, et seule une web
 * app ajoutee a l'ecran d'accueil echappe a la suppression des sept jours. Les deux
 * mecanismes se completent, aucun ne remplace l'autre.
 */

export type PersistenceState = 'granted' | 'refused' | 'unsupported'

export async function requestPersistentStorage(): Promise<PersistenceState> {
  if (typeof navigator === 'undefined' || navigator.storage?.persist === undefined) {
    return 'unsupported'
  }

  try {
    // Deja accorde : ne pas redemander, l'appel repete est inutile et certains
    // navigateurs le comptent comme une sollicitation.
    if (await navigator.storage.persisted?.()) {
      return 'granted'
    }
    return (await navigator.storage.persist()) ? 'granted' : 'refused'
  } catch {
    // Le refus n'est pas une panne : l'application reste utilisable, elle est
    // seulement plus exposee a l'eviction. On degrade, on ne bloque pas.
    return 'refused'
  }
}
