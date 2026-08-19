/**
 * Mises en forme du texte avant analyse.
 *
 * Trois vues, parce que les deux moities du filtrage ne cherchent pas la meme
 * chose :
 *
 * - `plainText` sert aux signaux de risque. Minuscules, accents retires,
 *   ponctuation ramenee a des espaces - assez pour que « J'ai plus envie
 *   d'vivre. » se lise, pas plus. On ne condense pas : quelqu'un en crise
 *   n'essaie pas d'echapper au filtre, et condenser ferait apparaitre des mots
 *   que personne n'a ecrits.
 * - `spacedText` sert aux numeros. Les nombres ecrits en toutes lettres
 *   redeviennent des chiffres, et les separateurs restent : c'est ce qui permet
 *   de reconnaitre « 97 12 34 56 » sans coller entre eux deux nombres qui n'ont
 *   rien a voir.
 * - `condensed` sert aux adresses, liens et pseudos : tout separateur disparait,
 *   « j e a n . d u p o n t » redevient lisible. Cette vue est agressive, elle ne
 *   doit jamais servir aux signaux de risque.
 */

import { LONGEST_NUMBER_WORDS, NUMBER_WORDS } from './french-numbers.js'

/** Minuscules, accents retires, tout le reste ramene a des espaces simples. */
export function plainText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Comme `plainText`, mais garde les symboles d'une adresse ou d'un lien.
 *
 * Le tiret n'en fait pas partie : il separe les nombres ecrits en toutes lettres
 * (« quatre-vingt-dix-sept »), et le garder empecherait de les lire. Un tiret
 * dans une adresse est perdu au passage, sans consequence - `condensed` recolle
 * de toute facon les morceaux.
 */
function symbolText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9@._+]+/g, ' ')
    .trim()
}

/**
 * Les nombres ecrits en lettres redeviennent des chiffres, les separateurs
 * restent.
 *
 * Lecture gloutonne : on essaie d'abord la plus longue sequence de mots, sinon
 * « quatre vingt dix sept » se lirait 90 puis 7.
 */
export function spacedText(text: string): string {
  const words = symbolText(text)
    .split(' ')
    .filter((word) => word !== '')
  const output: string[] = []

  for (let index = 0; index < words.length;) {
    let matched = false
    for (let span = Math.min(LONGEST_NUMBER_WORDS, words.length - index); span > 0; span -= 1) {
      const value = NUMBER_WORDS.get(words.slice(index, index + span).join(''))
      if (value !== undefined) {
        // Les valeurs sous 10 restent a un chiffre : « zero un » doit donner 0 1,
        // l'indicatif national du Benin depuis 2020, et non 00 01.
        output.push(String(value))
        index += span
        matched = true
        break
      }
    }
    if (!matched) {
      output.push(words[index] as string)
      index += 1
    }
  }

  return output.join(' ')
}

/**
 * Plus aucun separateur, et les symboles ecrits en toutes lettres retablis.
 *
 * « arobase » et « point » deviennent leurs symboles : ecrire une adresse en
 * toutes lettres est le contournement le plus courant, et il ne coute rien a
 * celui qui l'emploie.
 */
export function condensed(text: string): string {
  return spacedText(text)
    .replace(/\b(?:arobase|arobaz|at)\b/g, '@')
    .replace(/\b(?:point|dot)\b/g, '.')
    .replace(/\b(?:tiret|trait)\b/g, '-')
    .replace(/\b(?:underscore|souligne)\b/g, '_')
    .replace(/[^a-z0-9@._+-]+/g, '')
}
