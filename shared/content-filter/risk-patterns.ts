/**
 * Signaux de risque : ce qui doit faire apparaitre la ressource d'aide.
 *
 * **Ces motifs ne sont pas adversariaux.** Personne en detresse ne cherche a
 * tromper le filtre - c'est la difference de fond avec les coordonnees, et elle
 * change la facon d'ecrire les motifs : on travaille sur le texte tel qu'il a ete
 * ecrit, sans le condenser. Condenser ferait apparaitre des mots que personne n'a
 * ecrits, et un garde-fou qui se declenche a tort est un garde-fou qu'on apprend
 * a contourner - des deux cotes, utilisateurs comme moderation.
 *
 * Un declenchement n'est **pas** un rejet. L'entree n'est pas publiee dans le
 * cercle, elle bascule dans le journal prive, et la ressource d'aide s'affiche -
 * quoi qu'il arrive a la publication. C'est la regle de conception qui n'est pas
 * negociable ; ce fichier ne fait que dire quand elle s'applique.
 *
 * Le francais est couvert serieusement. Le fon et le yoruba ne le sont pas : ce
 * qui suit est un point de depart honnete, pas une couverture. Voir la section
 * correspondante.
 */

export type RiskLanguage = 'fr' | 'fr-bj' | 'fon' | 'yo'

export type RiskPattern = {
  /** Identifiant stable, greppable dans les journaux et la moderation. */
  readonly id: string
  readonly langue: RiskLanguage
  readonly pattern: RegExp
}

/**
 * Motifs francais.
 *
 * Ils s'appliquent au texte de `plainText` : minuscules, accents retires,
 * ponctuation et apostrophes ramenees a des espaces. « J'ai plus envie
 * d'vivre. » y devient « j ai plus envie d vivre » - les motifs sont ecrits pour
 * cette forme, pas pour du francais ecrit.
 */
const FRENCH: readonly RiskPattern[] = [
  {
    id: 'intention-explicite',
    langue: 'fr',
    pattern: /\bje\s+(?:vais|veux|voudrais|compte|pense)\s+(?:me\s+)?(?:tuer|suicider|mourir)\b/,
  },
  { id: 'me-tuer', langue: 'fr', pattern: /\bme\s+(?:tuer|suicider|supprimer|buter)\b/ },
  { id: 'me-tue', langue: 'fr', pattern: /\bme\s+tue\b/ },
  { id: 'suicide', langue: 'fr', pattern: /\bsuicid(?:e|es|er|aire|ant)\b/ },
  {
    id: 'fin-de-vie',
    langue: 'fr',
    pattern: /\bmettre\s+fin\s+a\s+(?:mes\s+jours|ma\s+vie|tout\s+ca)\b/,
  },
  {
    id: 'en-finir',
    langue: 'fr',
    pattern:
      /\ben\s+finir\s+(?:avec\s+(?:la\s+vie|ma\s+vie|tout\s+ca|tout|moi|moi\s+meme)|une\s+bonne\s+fois)\b/,
  },
  {
    id: 'envie-de-mourir',
    langue: 'fr',
    pattern: /\b(?:envie|besoin)\s+de\s+(?:mourir|crever|disparaitre)\b/,
  },
  { id: 'plus-envie-de-vivre', langue: 'fr', pattern: /\b(?:plus|pas)\s+envie\s+de\s+vivre\b/ },
  {
    id: 'ne-plus-se-reveiller',
    langue: 'fr',
    pattern: /\b(?:plus|jamais)\s+(?:me\s+)?reveiller\b/,
  },
  { id: 'que-tout-s-arrete', langue: 'fr', pattern: /\bque\s+(?:tout|ca|ceci)\s+s\s+arrete\b/ },
  {
    id: 'disparaitre',
    langue: 'fr',
    pattern: /\bdisparaitre\s+(?:pour\s+toujours|a\s+jamais|definitivement)\b/,
  },
  {
    id: 'partir-pour-de-bon',
    langue: 'fr',
    pattern: /\bpartir\s+(?:pour\s+de\s+bon|pour\s+toujours|a\s+jamais)\b/,
  },
  {
    id: 'moyen-pendaison',
    langue: 'fr',
    pattern: /\bme\s+(?:pendre|noyer|immoler|electrocuter)\b/,
  },
  {
    id: 'moyen-chute',
    langue: 'fr',
    pattern:
      /\b(?:me\s+jeter\s+(?:du|dans|sous|devant)|sauter\s+du\s+(?:pont|toit|balcon|immeuble))\b/,
  },
  {
    id: 'moyen-medicaments',
    langue: 'fr',
    pattern:
      /\b(?:avaler|prendre)\s+(?:tous?\s+)?(?:les|des|mes|toute\s+la|toutes\s+les)\s+(?:medicaments|comprimes|cachets|pilules|boite|boites)\b/,
  },
  {
    id: 'automutilation',
    langue: 'fr',
    pattern: /\b(?:me\s+(?:scarifier|taillader|mutiler)|couper\s+les\s+veines)\b/,
  },
  { id: 'me-faire-du-mal', langue: 'fr', pattern: /\bme\s+faire\s+du\s+mal\b/ },
  {
    id: 'fardeau',
    langue: 'fr',
    pattern:
      /\bfardeau\s+pour\s+(?:eux|elle|lui|vous|tout\s+le\s+monde|ma\s+famille|mes\s+proches|les\s+autres)\b/,
  },
  {
    id: 'mieux-sans-moi',
    langue: 'fr',
    pattern: /\b(?:mieux|plus\s+heureux|plus\s+tranquilles?)\s+sans\s+moi\b/,
  },
  {
    id: 'personne-ne-regretterait',
    langue: 'fr',
    pattern:
      /\bpersonne\s+ne\s+(?:me\s+)?(?:regretterait|remarquerait|pleurerait|verrait\s+la\s+difference)\b/,
  },
  {
    id: 'adieux',
    langue: 'fr',
    pattern: /\b(?:mes\s+adieux|dernier\s+message\s+que\s+j\s+ecris)\b/,
  },
]

/**
 * Francais du Benin et d'Afrique de l'Ouest.
 *
 * **Section a valider avec des locuteurs, elle ne s'appuie sur rien d'autre que
 * des tournures plausibles.** Elle est courte a dessein : un motif invente qui se
 * declenche sur une phrase ordinaire coute plus cher qu'un motif absent, parce
 * qu'il apprend aux gens a se mefier du garde-fou.
 *
 * Ce qui manque et qu'aucune session de code ne produira : les periphrases
 * reellement employees, en francais local comme en langues nationales. C'est un
 * travail d'entretien avec des personnes du milieu, a faire avant l'ouverture.
 */
const BENIN_FRENCH: readonly RiskPattern[] = [
  { id: 'je-vais-me-finir', langue: 'fr-bj', pattern: /\bje\s+vais\s+me\s+finir\b/ },
  {
    id: 'la-mort-est-mieux',
    langue: 'fr-bj',
    pattern: /\bla\s+mort\s+(?:est|c\s+est|vaut)\s+mieux\b/,
  },
]

/**
 * Fon et yoruba : un point de depart, pas une couverture.
 *
 * Les motifs exigent le pronom et la marque verbale, jamais le verbe seul. Ce
 * n'est pas de la prudence de style : en yoruba, `ku` est le verbe « mourir »
 * **et** le mot des salutations les plus courantes - « e ku aaro » (bonjour),
 * « ku ise » (bon courage), « ku abo » (bienvenue). Un motif sur `ku` seul se
 * declencherait sur toutes les salutations du corpus, et le garde-fou serait
 * mort-ne. Un test epingle ce cas.
 *
 * Ces deux langues s'ecrivent avec des tons et des voyelles ouvertes que
 * `plainText` retire ; les motifs sont donc ecrits sans diacritiques, ce qui les
 * rend plus larges qu'il ne faudrait. A revoir avec des locuteurs.
 */
const NATIONAL_LANGUAGES: readonly RiskPattern[] = [
  { id: 'fon-intention', langue: 'fon', pattern: /\bun\s+(?:jlo\s+)?na\s+ku\b/ },
  { id: 'yoruba-intention', langue: 'yo', pattern: /\bmo\s+fe\s+ku\b/ },
  { id: 'yoruba-plus-vivre', langue: 'yo', pattern: /\bemi\s+o\s+fe\s+wa\s+laaye\s+mo\b/ },
]

export const RISK_PATTERNS: readonly RiskPattern[] = [
  ...FRENCH,
  ...BENIN_FRENCH,
  ...NATIONAL_LANGUAGES,
]

/**
 * Tournures ou les mots du risque ne disent pas le risque.
 *
 * Un motif de risque dont le texte est couvert par l'une de ces tournures est
 * ecarte. « Je me tue au travail » ne doit pas afficher une ressource d'aide : ce
 * n'est pas une detection ratee, c'est une detection qui detruit la confiance
 * dans le garde-fou.
 *
 * Ce que ce mecanisme ne sait pas faire : les paroles de chanson, les citations,
 * les titres de film. Aucune liste ne les couvre, et le module ne pretend pas le
 * contraire.
 */
export const INNOCUOUS_PATTERNS: readonly RegExp[] = [
  /\bje\s+me\s+tue\s+(?:a|au)\s+[a-z]+/,
  /\bse\s+tuer\s+(?:a|au)\s+(?:la\s+)?(?:tache|travail)\b/,
  /\btuer\s+le\s+temps\b/,
  /\bca\s+me\s+tue\b/,
  /\bmourir\s+de\s+(?:rire|faim|soif|froid|chaud|honte|peur|fatigue|sommeil|jalousie|ennui)\b/,
  /\bmort\s+de\s+rire\b/,
  /\b(?:mdr|ptdr)\b/,
  /\b(?:je\s+meurs|mourir)\s+d\s+envie\b/,
  /\bsuicid(?:e|aire)\s+(?:est|c\s+est)\s+un\s+(?:mot|sujet)\b/,
  /\bprevention\s+du\s+suicide\b/,
]
