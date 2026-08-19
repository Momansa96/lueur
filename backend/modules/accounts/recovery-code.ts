/**
 * Code de recuperation : generation, normalisation, verification.
 *
 * Decision D-003. Six mots d'une liste de 2048 portent 66 bits d'entropie ; cinq
 * n'en donneraient que 55 et rateraient le plancher de 60 exige par la revue.
 *
 * Format : `lueur-<prefixe>-<six mots>`. Le prefixe est public, stocke en clair et
 * indexe : il permet de retrouver le compte. Les mots sont haches. Sans ce
 * decoupage, retrouver un compte imposerait de comparer le hachage de chaque ligne
 * de la table.
 *
 * La liste de mots est **injectee**, comme les migrations le sont dans
 * `src/storage/database.ts` : les tests eprouvent alors le mecanisme lui-meme
 * plutot que le contenu d'une liste particuliere.
 */

import { randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt) as (
  secret: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number }
) => Promise<Buffer>

export const WORDS_PER_CODE = 6
export const WORDLIST_SIZE = 2048
export const PREFIX_BYTES = 4
const PREFIX_PATTERN = /^[0-9a-f]{8}$/

// Parametres scrypt figes dans la chaine stockee : les relire de la base plutot
// que d'une constante permet de les durcir un jour sans invalider l'existant.
const SCRYPT = { N: 16_384, r: 8, p: 1 }
const KEY_LENGTH = 32

export type GeneratedCode = {
  /** Ce qu'on montre a la personne, une seule fois. */
  readonly code: string
  /** Stocke en clair et indexe. */
  readonly prefix: string
  /** Ce qui sera hache. Ne doit jamais etre journalise. */
  readonly secret: string
}

export class WordlistError extends Error {}

export function assertWordlist(words: readonly string[]): void {
  if (words.length !== WORDLIST_SIZE) {
    throw new WordlistError(
      `LUEUR_LISTE_MOTS_INVALIDE : ${words.length} mots au lieu de ${WORDLIST_SIZE}`
    )
  }
  // L'unicite se verifie **apres** normalisation, pas avant : deux mots qui ne
  // different que par un accent deviendraient le meme secret une fois retapes, et
  // le code de l'un ouvrirait le compte de l'autre.
  const normalized = words.map((word) => normalizeCode(word))
  if (new Set(normalized).size !== words.length) {
    throw new WordlistError('LUEUR_LISTE_MOTS_INVALIDE : doublon apres normalisation')
  }
}

/**
 * Normalise une saisie avant toute comparaison.
 *
 * Un code se retape a la main sur un clavier de telephone, souvent dans un mauvais
 * moment : refuser « ecrire » pour « ecrire » accentue serait un echec evitable.
 * Les accents sont retires des deux cotes, la liste BIP39 restant distincte sur
 * ses quatre premieres lettres.
 */
export function normalizeCode(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function generateRecoveryCode(words: readonly string[]): GeneratedCode {
  assertWordlist(words)

  // randomInt tire uniformement sur l'intervalle : un `% 2048` sur des octets
  // aleatoires introduirait un biais et rognerait l'entropie qu'on vient d'exiger.
  const chosen = Array.from(
    { length: WORDS_PER_CODE },
    () => words[randomInt(words.length)] as string
  )
  const prefix = randomBytes(PREFIX_BYTES).toString('hex')

  // Le secret est normalise **des la generation**, et c'est cette forme qui est
  // affichee. Hacher la forme accentuee tout en normalisant la saisie rendrait
  // irrecuperable tout compte dont le code contient un accent : la personne
  // retaperait exactement ce qu'on lui a montre, et ca ne correspondrait pas.
  const secret = normalizeCode(chosen.join('-'))

  return { code: `lueur-${prefix}-${secret}`, prefix, secret }
}

export type ParsedCode = { readonly prefix: string; readonly secret: string }

/** Retourne null pour toute forme invalide, sans distinguer laquelle. */
export function parseRecoveryCode(input: string): ParsedCode | null {
  const parts = normalizeCode(input).split('-')
  if (parts.length !== WORDS_PER_CODE + 2) return null
  if (parts[0] !== 'lueur') return null

  const prefix = parts[1] as string
  if (!PREFIX_PATTERN.test(prefix)) return null

  return { prefix, secret: parts.slice(2).join('-') }
}

export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await derive(secret, salt, KEY_LENGTH, SCRYPT)
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('hex')}$${key.toString('hex')}`
}

export async function verifySecret(secret: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, expected] = stored.split('$')
  if (scheme !== 'scrypt' || salt === undefined || expected === undefined) return false

  const key = await derive(secret, Buffer.from(salt, 'hex'), expected.length / 2, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  })
  const expectedBuffer = Buffer.from(expected, 'hex')
  if (key.length !== expectedBuffer.length) return false
  return timingSafeEqual(key, expectedBuffer)
}
