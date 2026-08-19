// @vitest-environment node
/**
 * Garde de la liste de mots.
 *
 * Ce fichier ne teste pas un comportement : il **epingle une donnee**. La liste
 * fait partie du format persiste (D-003), et toute modification invaliderait des
 * codes de recuperation deja remis a des gens. Ces tests sont la pour tomber le
 * jour ou quelqu'un y touche, volontairement ou non.
 */

import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { FRENCH_WORDS, FRENCH_WORDS_SHA256 } from '../wordlist.js'
import { WORDLIST_SIZE, assertWordlist, normalizeCode } from '../recovery-code.js'

describe('liste BIP39 francaise', () => {
  it('compte exactement 2048 mots', () => {
    expect(FRENCH_WORDS).toHaveLength(WORDLIST_SIZE)
  })

  it('a l empreinte attendue - toute modification fait tomber ce test', () => {
    const digest = createHash('sha256').update(FRENCH_WORDS.join('\n')).digest('hex')
    expect(digest).toBe(FRENCH_WORDS_SHA256)
  })

  it('passe le controle exige par le generateur', () => {
    expect(() => assertWordlist(FRENCH_WORDS)).not.toThrow()
  })

  it('ne contient aucun mot dont la normalisation casserait le decoupage', () => {
    // Le secret joint les mots par un tiret et se relit en coupant sur ce tiret.
    // Un mot qui en contiendrait un - ou qui se normaliserait en deux morceaux -
    // rendrait le decoupage ambigu et le code irrecuperable.
    for (const word of FRENCH_WORDS) {
      expect(normalizeCode(word)).not.toContain('-')
      expect(normalizeCode(word)).not.toBe('')
    }
  })
})
