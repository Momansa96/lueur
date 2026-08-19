// @vitest-environment node
/**
 * Le mecanisme du code de recuperation, eprouve sur une liste synthetique.
 *
 * La liste reelle n'est pas ce qui est teste ici : c'est le decoupage prefixe /
 * secret, la normalisation de la saisie et le hachage. Meme raison que pour
 * `src/storage/__tests__/migrations.test.ts`, qui eprouve le mecanisme de
 * migration plutot que le contenu d'une version.
 */

import { describe, expect, it } from 'vitest'
import {
  WORDLIST_SIZE,
  WORDS_PER_CODE,
  WordlistError,
  assertWordlist,
  generateRecoveryCode,
  hashSecret,
  normalizeCode,
  parseRecoveryCode,
  verifySecret,
} from '../recovery-code.js'

const WORDS = Array.from({ length: WORDLIST_SIZE }, (_, index) => `mot${index}`)

describe('liste de mots', () => {
  it('refuse une liste qui n a pas exactement 2048 mots', () => {
    expect(() => assertWordlist(WORDS.slice(0, 2047))).toThrow(WordlistError)
  })

  it('refuse deux mots qui ne different que par un accent', () => {
    // Ils donneraient le meme secret une fois retapes : le code de l'un ouvrirait
    // le compte de l'autre.
    const piege = [...WORDS.slice(0, WORDLIST_SIZE - 2), 'ecrire', 'écrire']
    expect(() => assertWordlist(piege)).toThrow(WordlistError)
  })

  it('accepte la liste synthetique', () => {
    expect(() => assertWordlist(WORDS)).not.toThrow()
  })
})

describe('generation', () => {
  it('tire six mots, soit 66 bits - cinq n en donneraient que 55', () => {
    const { code } = generateRecoveryCode(WORDS)
    const parts = code.split('-')
    expect(parts).toHaveLength(WORDS_PER_CODE + 2)
    expect(WORDS_PER_CODE * Math.log2(WORDLIST_SIZE)).toBeGreaterThanOrEqual(60)
  })

  it('produit un prefixe different a chaque tirage', () => {
    const prefixes = new Set(Array.from({ length: 50 }, () => generateRecoveryCode(WORDS).prefix))
    expect(prefixes.size).toBe(50)
  })

  it('se relit lui-meme', () => {
    const generated = generateRecoveryCode(WORDS)
    const parsed = parseRecoveryCode(generated.code)
    expect(parsed).not.toBeNull()
    expect(parsed?.prefix).toBe(generated.prefix)
    expect(parsed?.secret).toBe(generated.secret)
  })
})

describe('normalisation de la saisie', () => {
  it('absorbe accents, majuscules et separateurs', () => {
    expect(normalizeCode('  LUEUR — Écrire  ')).toBe('lueur-ecrire')
  })

  it('relit un code retape en majuscules et avec des espaces', () => {
    const generated = generateRecoveryCode(WORDS)
    const retape = generated.code.toUpperCase().replaceAll('-', ' ')
    expect(parseRecoveryCode(retape)?.secret).toBe(generated.secret)
  })

  it('relit un code dont les accents ont ete omis a la saisie', () => {
    const accentue = ['écrire', 'aérer', 'ôter', 'ceci', 'cela', 'voila']
    const secret = normalizeCode(accentue.join('-'))
    expect(parseRecoveryCode(`lueur-a1b2c3d4-${accentue.join('-')}`)?.secret).toBe(secret)
    expect(parseRecoveryCode('lueur-a1b2c3d4-ecrire-aerer-oter-ceci-cela-voila')?.secret).toBe(
      secret
    )
  })
})

describe('formes refusees', () => {
  const generated = generateRecoveryCode(WORDS)

  it.each([
    ['prefixe non hexadecimal', generated.code.replace(/lueur-\w{8}/, 'lueur-zzzzzzzz')],
    ['un mot de trop', `${generated.code}-mot1`],
    ['un mot de moins', generated.code.split('-').slice(0, -1).join('-')],
    ['sans le prefixe de marque', generated.code.replace('lueur-', '')],
    ['vide', ''],
  ])('rend null pour %s, sans dire laquelle', (_cas, saisie) => {
    expect(parseRecoveryCode(saisie)).toBeNull()
  })
})

describe('hachage', () => {
  it('accepte le bon secret et refuse un autre', async () => {
    const generated = generateRecoveryCode(WORDS)
    const stored = await hashSecret(generated.secret)
    expect(await verifySecret(generated.secret, stored)).toBe(true)
    expect(await verifySecret(generateRecoveryCode(WORDS).secret, stored)).toBe(false)
  })

  it('sale : deux hachages du meme secret different', async () => {
    const secret = generateRecoveryCode(WORDS).secret
    expect(await hashSecret(secret)).not.toBe(await hashSecret(secret))
  })

  it('refuse une chaine stockee illisible au lieu de lever', async () => {
    expect(await verifySecret('peu importe', 'nimporte quoi')).toBe(false)
  })
})
