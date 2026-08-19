/**
 * Motifs de coordonnees : ce qui permettrait de sortir du cercle.
 *
 * Le partage au cercle est anonyme. Une adresse, un numero, un pseudo suffisent a
 * emmener une conversation ailleurs, hors de tout garde-fou - c'est la premiere
 * chose qu'une personne mal intentionnee cherche a faire, et la revue (§2.4) le
 * dit sans detour : rien ne filtre l'entree cote Oreille.
 *
 * **Ces motifs sont adversariaux.** Contrairement aux signaux de risque, ils
 * visent quelqu'un qui essaie activement de passer : c'est pourquoi ils
 * travaillent sur le texte condense, ou espaces et ponctuation ont disparu.
 */

export type ContactKind = 'telephone' | 'courriel' | 'lien' | 'reseau'

/** Vue du texte sur laquelle le motif s'applique. Voir `normalize.ts`. */
export type ContactView = 'condensed' | 'spaced' | 'plain'

export type ContactPattern = {
  /** Identifiant stable, greppable dans les journaux et la moderation. */
  readonly id: string
  readonly kind: ContactKind
  readonly view: ContactView
  readonly pattern: RegExp
}

/**
 * Extensions retenues.
 *
 * Liste volontairement courte : les extensions du pays et de la region, celles
 * des grands services, et celles des raccourcisseurs. L'allonger sans fin
 * augmenterait les faux positifs sur des phrases collees par la condensation,
 * pour un gain nul - un lien peut de toute facon s'ecrire « point com ».
 */
const TLD =
  '(?:com|net|org|info|biz|io|me|app|xyz|site|online|link|page|live|shop|store|blog|tv|fr|bj|ci|tg|ng|sn|ml|bf|ne|ga|cm|cd|co|uk|ca|be|ch|gl|ly)'

/** Plateformes ou une conversation peut se poursuivre en prive. */
const PLATFORMS =
  '(?:instagram|insta|snapchat|snap|whatsapp|whatsap|telegram|facebook|fb|messenger|tiktok|twitter|discord|viber|imo|skype|zoom)'

/** Ce qui, a cote d'une plateforme, ressemble a un identifiant. */
// Les limites de mot ne sont pas decoratives : sans elles, « video » contient
// « id » et toute video vue sur facebook devenait un partage de coordonnees.
const HANDLE = '(?:@[a-z0-9._]{3,}|[0-9]{5,}|\\b(?:pseudo|compte|identifiant|id|profil)\\b)'

export const CONTACT_PATTERNS: readonly ContactPattern[] = [
  {
    id: 'courriel',
    kind: 'courriel',
    view: 'condensed',
    // « arobase » et « point » sont deja redevenus des symboles a la condensation.
    pattern: /[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}/g,
  },
  {
    id: 'lien-explicite',
    kind: 'lien',
    view: 'condensed',
    pattern: new RegExp(`(?:https?|www)[a-z0-9._-]*\\.[a-z]{2,}`, 'g'),
  },
  {
    id: 'nom-de-domaine',
    kind: 'lien',
    view: 'condensed',
    // La limite de mot finale est ce qui evite d'attraper « fini.commencer »
    // recolle par la condensation : sans elle, toute phrase ponctuee deviendrait
    // un lien.
    pattern: new RegExp(`[a-z0-9-]{2,}\\.${TLD}\\b`, 'g'),
  },
  {
    id: 'telephone-international',
    kind: 'telephone',
    view: 'spaced',
    pattern: /(?:\+|00)[ .]?229(?:[ .]?\d){6,}/g,
  },
  {
    id: 'telephone',
    kind: 'telephone',
    view: 'spaced',
    // Huit chiffres : un numero beninois en comptait huit avant 2020, dix depuis.
    // Sous ce seuil on attraperait des dates et des montants.
    //
    // Les separateurs sont tolores entre les chiffres mais la vue les conserve :
    // sur un texte ou tout serait colle, « en 2026, 27 ans, 15000 francs »
    // formerait un faux numero de onze chiffres. Un mot suffit a rompre la suite,
    // ce qui est le cas de presque toute phrase reelle.
    pattern: /(?:\d[ ._+-]{0,2}){8,}/g,
  },
  {
    id: 'pseudo',
    kind: 'reseau',
    view: 'condensed',
    pattern: /@[a-z0-9._]{3,}/g,
  },
  {
    id: 'plateforme-et-identifiant',
    kind: 'reseau',
    view: 'plain',
    // Nommer une plateforme n'est pas donner ses coordonnees : « je l'ai vu sur
    // facebook » doit passer. C'est la proximite avec un identifiant qui fait le
    // signalement.
    pattern: new RegExp(
      `\\b${PLATFORMS}\\b.{0,40}?${HANDLE}|${HANDLE}.{0,40}?\\b${PLATFORMS}\\b`,
      'gs'
    ),
  },
]
