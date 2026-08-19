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

const LUNDI_VENDREDI = [1, 2, 3, 4, 5] as const
const SAMEDI = [6] as const

/**
 * L'ordre compte : la ressource permanente d'abord.
 *
 * La nuit et le dimanche, c'est la seule qui repond - et c'est la que l'ecran est
 * consulte. Faire lire deux blocs avant d'arriver au numero qui decroche est un
 * cout qu'on ne mesure pas depuis un bureau.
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
  {
    id: 'abms-7344',
    name: 'Ligne 7344 — ABMS',
    what: 'Un numéro court, pour parler à quelqu’un.',
    numbers: [{ label: '7344', dial: '7344' }],
    schedule: [
      { days: LUNDI_VENDREDI, fromMinutes: 9 * 60, toMinutes: 21 * 60 },
      { days: SAMEDI, fromMinutes: 9 * 60, toMinutes: 17 * 60 },
    ],
    hours: 'Du lundi au vendredi, 9 h – 21 h. Le samedi, 9 h – 17 h.',
    // La gratuite depuis Celtiis n'est pas connue. On annonce donc ce qui est
    // verifie et on avertit pour le reste : quelqu'un sans credit qui compose un
    // numero qu'il croit gratuit et qui echoue vit un second abandon.
    note: 'Appel gratuit depuis MTN et Moov. Depuis un autre réseau, il peut être payant.',
  },
]
