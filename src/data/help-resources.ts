/**
 * Ressources d'aide affichees a l'utilisateur.
 *
 * **Ce fichier n'est pas du contenu ordinaire.** Ce qu'il contient est compose par
 * quelqu'un au pire moment de sa journee. Un numero faux, un horaire optimiste ou
 * une ligne qui sonne dans le vide confirme l'abandon plutot que de le rompre - et
 * c'est exactement le scenario d'echec releve au §2.1 de la revue.
 *
 * Regles qui ne se devinent pas en lisant la liste :
 *
 * - **Aucun numero n'entre ici sans avoir ete compose pour de vrai**, de jour comme
 *   de nuit, et sans accord de la structure pour etre affiche. La provenance et la
 *   date de verification vivent dans `docs/RESSOURCE_D_AIDE.md`.
 * - **Jamais le 117.** C'est la Police Republicaine, pas une ligne d'ecoute.
 * - Les horaires sont ceux ou l'on decroche, pas ceux qui sont annonces, et ils
 *   s'evaluent dans le fuseau de la structure (`opening-hours.ts`).
 * - Aucune revendication therapeutique, aucune promesse de delai.
 */

import type { Schedule } from '../utils/opening-hours'

export type HelpResource = {
  readonly id: string
  readonly name: string
  /** Ce que la personne trouvera au bout du fil, en une phrase. */
  readonly what: string
  readonly numbers: readonly { readonly label: string; readonly dial: string }[]
  readonly schedule: Schedule
  /** Horaires en clair, affiches meme quand la ressource est ouverte. */
  readonly hours: string
  /** Ce qu'il faut savoir avant d'appeler : cout, reseau, conditions. */
  readonly note?: string
}

/**
 * Ce qui n'est PAS dans cette liste, et pourquoi.
 *
 * La ligne courte **7344 de l'ABMS** (annoncee du lundi au vendredi 9 h - 21 h et
 * le samedi 9 h - 17 h, gratuite depuis MTN et Moov) n'y figure pas : elle n'a pas
 * encore ete composee. Tant qu'on ne l'a pas entendue decrocher, l'afficher
 * reviendrait a envoyer quelqu'un vers une sonnerie sans reponse au moment ou il
 * en a le plus besoin. Elle entre le jour de l'appel, pas avant - la question de
 * la gratuite depuis Celtiis se pose au meme moment.
 */
export const HELP_RESOURCES: readonly HelpResource[] = [
  {
    id: 'cnhu-urgences-psychiatriques',
    name: 'Urgences psychiatriques — CNHU de Cotonou',
    what: 'Une équipe hospitalière, joignable à toute heure.',
    numbers: [
      { label: '01 55 01 44 07', dial: '+2290155014407' },
      { label: '01 40 61 28 62', dial: '+2290140612862' },
    ],
    // Ouvert en permanence : ni jour ni heure a verifier.
    schedule: null,
    hours: 'Jour et nuit, tous les jours.',
  },
]
