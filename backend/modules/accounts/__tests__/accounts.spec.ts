// @vitest-environment node
/**
 * Le parcours de compte, contre un vrai Postgres.
 *
 * C'est le livrable verifiable du jalon 2 : creer un compte, noter le code, le
 * saisir ailleurs, retrouver le compte, le supprimer, et constater que le code ne
 * fonctionne plus.
 *
 * Ne s'execute que si `TEST_DATABASE_URL` est defini.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Pool } from 'pg'
import { migrate } from '../../../data/migrate.js'
import { TEST_DATABASE_URL, resetSchema, testPool } from '../../../test-support/schema.js'
import {
  closeSession,
  createAccount,
  deleteAccount,
  findSession,
  readProfile,
  recoverAccount,
  updateProfile,
} from '../accounts.service.js'
import { FRENCH_WORDS } from '../wordlist.js'

const SCHEMA = 'test_comptes'
const suite = TEST_DATABASE_URL === undefined ? describe.skip : describe

suite('comptes anonymes', () => {
  let pool: Pool

  beforeAll(async () => {
    pool = testPool(SCHEMA)
    await resetSchema(pool, SCHEMA)
    await migrate(pool)
  })

  afterAll(async () => {
    await pool.end()
  })

  it('cree un compte et ouvre une session', async () => {
    const { code, session } = await createAccount(pool, FRENCH_WORDS)
    expect(code.startsWith('lueur-')).toBe(true)
    expect(await findSession(pool, session.token)).toBe(session.accountId)
  })

  it('retrouve le compte depuis un autre navigateur', async () => {
    const created = await createAccount(pool, FRENCH_WORDS)
    // « Un autre navigateur » : aucun cookie, rien que le code recopie a la main.
    const recovered = await recoverAccount(pool, created.code)
    expect(recovered?.accountId).toBe(created.session.accountId)
    // Et la session ouverte est bien une nouvelle, pas celle d'origine.
    expect(recovered?.token).not.toBe(created.session.token)
  })

  it('accepte le code retape en majuscules, avec des espaces et sans accent', async () => {
    const created = await createAccount(pool, FRENCH_WORDS)
    const retape = ` ${created.code.toUpperCase().replaceAll('-', ' ')} `
    expect((await recoverAccount(pool, retape))?.accountId).toBe(created.session.accountId)
  })

  it('refuse un code au bon format mais faux', async () => {
    const created = await createAccount(pool, FRENCH_WORDS)
    const faux = created.code.replace(/-\w+$/, '-zoologie')
    expect(await recoverAccount(pool, faux)).toBeNull()
  })

  it.each([
    ['prefixe inconnu', 'lueur-00000000-abaisser-abandon-abdiquer-abeille-abolir-aborder'],
    ['format invalide', 'nimporte quoi'],
    ['vide', ''],
  ])('refuse %s en rendant null, sans distinguer la cause', async (_cas, saisie) => {
    expect(await recoverAccount(pool, saisie)).toBeNull()
  })

  it('bride apres dix echecs, meme pour le bon code', async () => {
    const created = await createAccount(pool, FRENCH_WORDS)
    const faux = created.code.replace(/-\w+$/, '-zoologie')
    for (let essai = 0; essai < 10; essai += 1) {
      expect(await recoverAccount(pool, faux)).toBeNull()
    }
    // Le bon code ne passe plus : la limitation porte sur le prefixe, pas sur la
    // justesse du secret - sinon elle ne freinerait pas une enumeration.
    expect(await recoverAccount(pool, created.code)).toBeNull()
  })

  it('rend le code inutilisable apres suppression du compte', async () => {
    const created = await createAccount(pool, FRENCH_WORDS)
    await deleteAccount(pool, created.session.accountId)

    expect(await recoverAccount(pool, created.code)).toBeNull()
    // La session ouverte tombe aussi, par cascade.
    expect(await findSession(pool, created.session.token)).toBeNull()
  })

  it('ferme une session sans toucher au compte', async () => {
    const created = await createAccount(pool, FRENCH_WORDS)
    await closeSession(pool, created.session.token)

    expect(await findSession(pool, created.session.token)).toBeNull()
    expect((await recoverAccount(pool, created.code))?.accountId).toBe(created.session.accountId)
  })

  it('naît avec le profil qui n ouvre rien', async () => {
    const created = await createAccount(pool, FRENCH_WORDS)
    expect(await readProfile(pool, created.session.accountId)).toBe('partage')
  })

  it('change de profil, et le relit apres une recuperation ailleurs', async () => {
    const created = await createAccount(pool, FRENCH_WORDS)
    expect(await updateProfile(pool, created.session.accountId, 'oreille')).toBe('oreille')

    // « Ailleurs » : autre navigateur, autre session, meme compte. Le profil suit
    // le compte, pas la session - sinon il se perdrait au changement d'appareil.
    const recovered = await recoverAccount(pool, created.code)
    expect(await readProfile(pool, recovered?.accountId as string)).toBe('oreille')
  })

  it('revient sur son choix', async () => {
    const created = await createAccount(pool, FRENCH_WORDS)
    await updateProfile(pool, created.session.accountId, 'oreille')
    expect(await updateProfile(pool, created.session.accountId, 'partage')).toBe('partage')
    expect(await readProfile(pool, created.session.accountId)).toBe('partage')
  })

  it('ne rend ni n ecrit de profil pour un compte supprime', async () => {
    const created = await createAccount(pool, FRENCH_WORDS)
    await deleteAccount(pool, created.session.accountId)

    expect(await readProfile(pool, created.session.accountId)).toBeNull()
    expect(await updateProfile(pool, created.session.accountId, 'oreille')).toBeNull()
  })

  it('refuse en base une valeur que le serveur n aurait pas filtree', async () => {
    // Le filtrage applicatif est l'autorite, mais il ne couvre que les chemins
    // qu'on a ecrits. La contrainte, elle, couvre ceux qu'on ecrira.
    const created = await createAccount(pool, FRENCH_WORDS)
    await expect(
      pool.query('update accounts set profile_type = $2 where id = $1', [
        created.session.accountId,
        'moderateur',
      ])
    ).rejects.toThrow()
  })

  it('met le meme temps a refuser un prefixe inconnu qu un secret faux', async () => {
    const created = await createAccount(pool, FRENCH_WORDS)
    const faux = created.code.replace(/-\w+$/, '-zoologie')
    const inconnu = 'lueur-00000000-abaisser-abandon-abdiquer-abeille-abolir-aborder'

    const chronometre = async (saisie: string): Promise<number> => {
      const debut = performance.now()
      await recoverAccount(pool, saisie)
      return performance.now() - debut
    }

    // Sans le hachage leurre, le prefixe inconnu repondrait sans lancer de scrypt :
    // l'ecart serait d'un ordre de grandeur, et la duree dirait a un attaquant
    // quels prefixes existent. La tolerance est large a dessein - on cherche a
    // exclure un ecart massif, pas a mesurer finement.
    const secretFaux = Math.min(await chronometre(faux), await chronometre(faux))
    const prefixeInconnu = Math.min(await chronometre(inconnu), await chronometre(inconnu))

    expect(prefixeInconnu / secretFaux).toBeGreaterThan(0.25)
    expect(prefixeInconnu / secretFaux).toBeLessThan(4)
  })
})
