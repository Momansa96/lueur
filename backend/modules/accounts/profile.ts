/**
 * Type de profil d'un compte.
 *
 * Deux valeurs, et elles sont **persistees** : elles vivent en base, transitent sur
 * le reseau et sont recopiees dans la contrainte de la migration v2. Les renommer
 * demande une migration, pas une edition ici.
 *
 * `partage` est le defaut, y compris pour les comptes crees avant que la colonne
 * existe. Le defaut inverse donnerait le role d'Oreille a des comptes qui ne l'ont
 * pas demande - or c'est precisement l'entree que rien ne filtre (revue §2.4).
 *
 * Le profil ne donne aujourd'hui aucun droit : le cercle n'existe qu'au jalon 4.
 * C'est une declaration d'intention, et l'ecran le dit.
 */

export const PROFILE_TYPES = ['partage', 'oreille'] as const

export type ProfileType = (typeof PROFILE_TYPES)[number]

export const DEFAULT_PROFILE: ProfileType = 'partage'

/**
 * Reconnait une valeur de profil, ou rend `null`.
 *
 * Aucune tolerance : ni casse, ni espaces. La valeur ne vient pas d'une saisie
 * humaine mais de notre propre client, et accepter des variantes reviendrait a
 * accepter demain une valeur mal ecrite qu'on ne saurait plus interpreter.
 */
export function parseProfileType(value: unknown): ProfileType | null {
  return PROFILE_TYPES.find((profile) => profile === value) ?? null
}
