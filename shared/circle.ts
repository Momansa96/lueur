/**
 * Constantes du cercle, partagees par le client et le serveur.
 *
 * Elles ne sont pas ici par gout de la centralisation : chacune est un chiffre que
 * les deux cotes doivent lire pareil. Une limite de longueur plus basse cote
 * serveur que cote client produirait un refus apres coup, sur un texte que
 * l'application avait laisse ecrire — soit exactement le message d'echec qu'on ne
 * sait pas expliquer.
 */

/**
 * Longueur maximale d'une entree partagee.
 *
 * **Ne doit jamais etre inferieure a `JOURNAL_MAX_LENGTH`** : une entree partagee
 * est la copie d'une entree locale, et une limite plus basse rendrait certaines
 * entrees impossibles a partager sans les tronquer. Un test le verifie du cote de
 * l'application, la ou les deux valeurs se rencontrent.
 */
export const SHARED_BODY_MAX_LENGTH = 4000

/**
 * Reponses de soutien par entree recue.
 *
 * Le quota se pose **par entree**, jamais par Oreille emettrice : brider les
 * Oreilles reduirait l'offre la ou elle manque deja, et le cercle vide est le
 * risque produit numero un (revue §2.2). Il se tient par un index unique partiel
 * en base, pas par un comptage relu au moment d'ecrire.
 */
export const MAX_RESPONSES_PER_ENTRY = 3

/**
 * Longueur maximale d'une reponse de soutien.
 *
 * Bien plus courte que l'entree, et volontairement : on repond a quelqu'un, on ne
 * lui ecrit pas une lettre. Une reponse longue derive vers le conseil et le recit
 * de soi, alors que ce qui aide est d'etre lu et de le savoir.
 */
export const RESPONSE_MAX_LENGTH = 1000
