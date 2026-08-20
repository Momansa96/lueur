/**
 * Tags d'affinite du cercle — **liste fermee, sans texte libre.**
 *
 * Ils servent a deux gestes symetriques : celui qui partage dit dans quel etat il
 * est, celle ou celui qui ecoute choisit ce qu'il se sent capable de lire. Sans
 * eux, le flux est un mur indifferencie et les Oreilles s'epuisent sur ce qu'elles
 * ne peuvent pas porter.
 *
 * **Pas de texte libre, jamais.** Un tag saisi a la main desanonymise : « Licencie
 * de la mairie de Porto-Novo » identifie une personne unique dans une communaute
 * de quelques centaines. La liste fermee est la seule forme qui tienne cette
 * promesse, et c'est pourquoi elle est courte.
 *
 * **Des etats, jamais des situations.** « Isolement » decrit ce qu'on ressent et
 * peut etre vrai de milliers de gens ; « violences a la maison » decrit un fait,
 * expose son auteur, et le rend reperable par ceux-la memes qu'il fuit. La regle
 * n'est pas esthetique : elle est ce qui rend le tag non identifiant.
 *
 * **Ce que la liste ecarte volontairement**, et qu'on ne rouvre pas sans une
 * decision ecrite :
 *
 * - **Les idees suicidaires.** Ce n'est pas un filtre de lecture, c'est le
 *   garde-fou de crise, avec la ressource d'aide a l'ecran. En faire un tag
 *   reviendrait a ranger la detresse aigue dans un rayon qu'on parcourt.
 * - **Les violences subies.** Un tag rend le sujet cherchable ; dans une petite
 *   communaute, cela met en danger la personne qui le porte.
 * - **Tout ce qui touche a la sante, a l'orientation, a la religion ou a
 *   l'appartenance.** Ce sont des donnees sensibles au sens de l'article 394 du
 *   Code du numerique, et D-001 a precisement vide le serveur de ces donnees-la.
 *   Les remettre par la porte du tag annulerait la decision.
 *
 * **Les identifiants sont un format persiste**, au meme titre que les valeurs de
 * profil (D-004) : ils partent en base, ils reviennent dans des entrees ecrites il
 * y a des mois. On en ajoute par migration, on n'en renomme aucun, et on ne retire
 * pas un tag encore porte par des entrees existantes.
 */

export type AffinityTag = (typeof AFFINITY_TAGS)[number]['id']

// Quinze au plus (regle produit). Les identifiants sont en francais sans accent :
// ils voyagent en base, dans des URL de filtre et dans des tests, la ou un accent
// se fait mal recopier. Le libelle affiche, lui, est accentue normalement.
export const AFFINITY_TAGS = [
  { id: 'isolement', label: 'Isolement' },
  { id: 'fatigue', label: 'Fatigue' },
  { id: 'sommeil', label: 'Sommeil difficile' },
  { id: 'anxiete', label: 'Anxiété' },
  { id: 'tristesse', label: 'Tristesse' },
  { id: 'colere', label: 'Colère' },
  { id: 'charge-mentale', label: 'Charge mentale' },
  { id: 'confiance', label: 'Confiance en soi' },
  { id: 'perte-de-sens', label: 'Perte de sens' },
  { id: 'honte', label: 'Honte' },
  { id: 'deuil', label: 'Deuil' },
  { id: 'famille', label: 'Pression familiale' },
  { id: 'argent', label: 'Souci d’argent' },
  { id: 'avenir', label: 'Peur de l’avenir' },
  { id: 'ecoute', label: 'Besoin d’être écouté' },
] as const

/**
 * Nombre de tags portes par une entree partagee.
 *
 * Au moins un : une entree sans tag n'apparait dans aucun filtre, elle tombe donc
 * dans l'angle mort du cercle — exactement le contenu sans reponse que le produit
 * cherche a eviter. Trois au plus : au-dela, tout le monde coche tout, le filtre
 * ne filtre plus rien et les Oreilles retrouvent le mur indifferencie.
 */
export const MIN_TAGS_PER_ENTRY = 1
export const MAX_TAGS_PER_ENTRY = 3

const TAG_IDS: ReadonlySet<string> = new Set(AFFINITY_TAGS.map((tag) => tag.id))

export function isAffinityTag(value: unknown): value is AffinityTag {
  return typeof value === 'string' && TAG_IDS.has(value)
}

export function labelOf(tag: AffinityTag): string {
  // Le `find` ne peut pas echouer : `AffinityTag` est derive de la liste elle-meme.
  return AFFINITY_TAGS.find((candidate) => candidate.id === tag)!.label
}

export type TagSelectionError =
  'tag-inconnu' | 'tags-en-double' | 'tags-trop-nombreux' | 'tags-absents'

/**
 * Selection de tags recue d'un client, validee.
 *
 * Le serveur appelle cette fonction sur ce qu'il recoit : la liste est fermee du
 * cote du client comme du sien, mais seul le sien fait autorite. Un client modifie
 * qui inventerait un tag ecrirait sinon une valeur que plus aucun filtre ne sait
 * afficher — l'entree deviendrait invisible sans que personne le remarque.
 *
 * L'ordre d'arrivee est conserve : c'est celui que la personne a choisi, et le
 * reordonner ferait diverger l'affichage local de ce qui est enregistre.
 */
export function parseAffinityTags(
  value: unknown
): { ok: true; tags: AffinityTag[] } | { ok: false; error: TagSelectionError } {
  if (!Array.isArray(value) || value.length < MIN_TAGS_PER_ENTRY) {
    return { ok: false, error: 'tags-absents' }
  }
  if (value.length > MAX_TAGS_PER_ENTRY) {
    return { ok: false, error: 'tags-trop-nombreux' }
  }
  const tags: AffinityTag[] = []
  for (const candidate of value) {
    if (!isAffinityTag(candidate)) {
      return { ok: false, error: 'tag-inconnu' }
    }
    // Le doublon est refuse plutot que dedoublonne : une selection dedoublonnee en
    // silence renverrait moins de tags que ce que l'ecran affiche.
    if (tags.includes(candidate)) {
      return { ok: false, error: 'tags-en-double' }
    }
    tags.push(candidate)
  }
  return { ok: true, tags }
}
