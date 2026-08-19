/**
 * Filtrage de contenu — **un ralentisseur, pas une barriere.**
 *
 * Cette phrase fait partie du livrable, et elle n'est pas une precaution de
 * style. Une expression reguliere attrape « +229 97 12 34 56 » et
 * « instagram.com/x ». Elle n'attrape pas un numero dicte a l'oral dans une
 * metaphore, un pseudo enfoui dans une phrase, une adresse deguisee en jeu de
 * mots, ni la centieme variante inventee demain. Quiconque veut passer, passe.
 *
 * Ce que ce module fait vraiment : il ajoute un cout et un delai a la
 * transmission de coordonnees, et il rend visible ce qui l'etait pas. Ce qu'il ne
 * fait pas : proteger. La protection vient de la moderation humaine, des quotas,
 * et du signalement - pas d'ici. Concevoir la suite en s'appuyant sur ce module
 * comme sur une securite est l'erreur que la revue (§2.5) demande d'eviter.
 *
 * Meme chose du cote des signaux de risque : ils reperent des formulations
 * explicites. Une personne qui ne dit rien n'est pas reperee, et c'est le cas le
 * plus frequent.
 *
 * **Une seule implementation, deux appels** : le client pour le retour immediat,
 * le serveur comme autorite. Le serveur recalcule toujours.
 */

export { inspectContent } from './inspect.js'
export type { ContactSignal, ContentDecision, ContentVerdict, RiskSignal } from './inspect.js'
export type { ContactKind } from './contact-patterns.js'
export type { RiskLanguage } from './risk-patterns.js'
