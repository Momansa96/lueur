/**
 * Prompts d'ouverture du journal guide.
 *
 * On n'entre jamais dans le journal par un champ vide : la page blanche est ce qui
 * fait renoncer, et le prompt oriente vers le concret plutot que vers la rumination.
 */

// PROVISOIRE_PROMPTS_JOURNAL — voir docs/ACTIONS_MANUELLES.md, action A-005.
//
// Cette liste est un provisoire de travail. Elle n'a pas ete relue, et elle ne doit
// pas atteindre la production en l'etat : le job `provisoire` de la CI echoue sur
// main tant que ce marqueur subsiste.
//
// Ce que la liste definitive doit respecter, d'apres A-005 :
//   - 15 a 20 questions ;
//   - inviter a decrire une sensation ou un fait concret, plutot qu'a expliquer
//     pourquoi on va mal - c'est ce qui distingue le journal de la rumination ;
//   - ne supposer ni contexte occidental, ni emploi salarie, ni suivi therapeutique.
export const JOURNAL_PROMPTS: readonly string[] = [
  "Qu'est-ce qui a occupé le plus de place dans ta journée ?",
  'Y a-t-il eu un moment où tu t’es senti un peu plus léger ?',
  'Qu’est-ce que ton corps te dit aujourd’hui ?',
  'À qui as-tu parlé aujourd’hui, même brièvement ?',
  'Quelle est la première chose que tu as remarquée en te levant ?',
  'Qu’est-ce qui t’a demandé le plus d’énergie aujourd’hui ?',
  'Y a-t-il quelque chose que tu remets à demain ?',
  'Qu’est-ce que tu as mangé, et est-ce que tu avais faim ?',
  'Qu’est-ce qui t’a fait sortir de chez toi, ou t’en a empêché ?',
  'Qu’est-ce que tu as entendu aujourd’hui qui te reste en tête ?',
  'Comment as-tu dormi cette nuit ?',
  'Qu’est-ce que tu ferais maintenant si personne ne te regardait ?',
  'Y a-t-il une chose, même minuscule, que tu as terminée aujourd’hui ?',
  'Qu’est-ce que tu aimerais que quelqu’un comprenne, sans avoir à l’expliquer ?',
  'Quel moment de la journée as-tu trouvé le plus calme ?',
]

/**
 * Prompt du jour.
 *
 * La rotation est deterministe et indexee sur le jour local : la question ne change
 * pas si l'ecran se rafraichit, et deux ouvertures le meme jour proposent la meme
 * entree en cours. Un tirage aleatoire donnerait l'impression que l'application
 * hesite.
 */
export function promptForDay(day: string, prompts: readonly string[] = JOURNAL_PROMPTS): string {
  if (prompts.length === 0) {
    throw new Error('Aucun prompt de journal disponible')
  }
  const seed = [...day].reduce((total, character) => total + character.charCodeAt(0), 0)
  return prompts[seed % prompts.length] as string
}
