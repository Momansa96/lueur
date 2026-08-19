// @vitest-environment node
/**
 * Migrations Postgres, eprouvees contre une vraie base.
 *
 * Un test qui verifie qu'une fonction de migration a ete appelee prouve l'appel,
 * pas l'ecriture - c'est precisement ce qui laisse passer un mauvais type de
 * colonne. Ces tests parlent donc a un Postgres reel.
 *
 * Ils ne s'executent que si `TEST_DATABASE_URL` est defini. La selection des
 * migrations, elle, se teste sans base et tourne toujours.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Pool } from 'pg'
import { migrate, readSchemaVersion } from '../migrate.js'
import { MIGRATIONS, SCHEMA_VERSION, migrationsToApply } from '../migrations.js'
import { TEST_DATABASE_URL, resetSchema, tablesIn, testPool } from '../../test-support/schema.js'

const SCHEMA = 'test_migrations'
const suite = TEST_DATABASE_URL === undefined ? describe.skip : describe

describe('choix des migrations a appliquer', () => {
  it('ne rejoue pas ce qui est deja pose', () => {
    expect(migrationsToApply(SCHEMA_VERSION)).toHaveLength(0)
    expect(migrationsToApply(0)).toHaveLength(MIGRATIONS.length)
  })

  it('les applique dans l ordre croissant', () => {
    const versions = migrationsToApply(0).map((migration) => migration.version)
    expect(versions).toEqual([...versions].sort((left, right) => left - right))
  })
})

suite('contre un Postgres reel', () => {
  let pool: Pool

  beforeAll(async () => {
    pool = testPool(SCHEMA)
    await resetSchema(pool, SCHEMA)
  })

  afterAll(async () => {
    await pool.end()
  })

  it('part de zero et pose la version attendue', async () => {
    expect(await readSchemaVersion(pool)).toBe(0)
    expect(await migrate(pool)).toBe(SCHEMA_VERSION)
    expect(await readSchemaVersion(pool)).toBe(SCHEMA_VERSION)
  })

  it('cree reellement les tables, pas seulement la ligne de version', async () => {
    expect(await tablesIn(pool, SCHEMA)).toEqual([
      'accounts',
      'crisis_flags',
      'journal_entries',
      'push_subscriptions',
      'recovery_attempts',
      'reports',
      'schema_version',
      'sessions',
    ])
  })

  it('rend le prefixe de recuperation unique', async () => {
    await pool.query(
      "insert into accounts (recovery_prefix, recovery_hash) values ('deadbeef', 'x')"
    )
    await expect(
      pool.query("insert into accounts (recovery_prefix, recovery_hash) values ('deadbeef', 'y')")
    ).rejects.toThrow()
  })

  it('supprime les sessions avec le compte, par cascade', async () => {
    const account = await pool.query<{ id: string }>(
      `insert into accounts (recovery_prefix, recovery_hash) values ('cafe0001', 'x')
       returning id`
    )
    const id = account.rows[0]?.id as string
    await pool.query('insert into sessions (token_hash, account_id) values ($1, $2)', ['t1', id])

    await pool.query('delete from accounts where id = $1', [id])
    const left = await pool.query('select 1 from sessions where account_id = $1', [id])
    expect(left.rowCount).toBe(0)
  })

  it('n accepte que les trois statuts de publication', async () => {
    const compte = await pool.query<{ id: string }>(
      `insert into accounts (recovery_prefix, recovery_hash) values ('beef0001', 'x')
       returning id`
    )
    const auteur = compte.rows[0]?.id as string

    await expect(
      pool.query('insert into journal_entries (author_id, body, status) values ($1, $2, $3)', [
        auteur,
        'texte',
        'valide',
      ])
    ).rejects.toThrow()

    // Et le defaut ne publie rien : une entree qui arrive sans decision attend.
    const posee = await pool.query<{ status: string }>(
      `insert into journal_entries (author_id, body) values ($1, 'texte') returning status`,
      [auteur]
    )
    expect(posee.rows[0]?.status).toBe('en_revue')
  })

  it('emporte le contenu partage avec le compte supprime', async () => {
    const compte = await pool.query<{ id: string }>(
      `insert into accounts (recovery_prefix, recovery_hash) values ('beef0002', 'x')
       returning id`
    )
    const auteur = compte.rows[0]?.id as string
    await pool.query(`insert into journal_entries (author_id, body) values ($1, 'texte')`, [auteur])

    await pool.query('delete from accounts where id = $1', [auteur])
    const restant = await pool.query('select 1 from journal_entries where author_id = $1', [auteur])
    expect(restant.rowCount).toBe(0)
  })

  it('laisse un signal viser une reponse, table qui n existe pas encore', async () => {
    // C'est le point de la correction §3 de la revue : une reponse d'Oreille peut
    // porter un signal autant qu'une entree. Le schema doit l'accepter avant que
    // les reponses existent, sinon la table serait a refaire au jalon 4.
    await expect(
      pool.query(
        `insert into crisis_flags (target_kind, target_id, signals)
         values ('reponse', gen_random_uuid(), array['intention-explicite'])`
      )
    ).resolves.toBeTruthy()

    await expect(
      pool.query(
        `insert into crisis_flags (target_kind, target_id, signals)
         values ('commentaire', gen_random_uuid(), array['intention-explicite'])`
      )
    ).rejects.toThrow()
  })

  it('refuse un signal sans motif', async () => {
    // Un signal vide ne dit rien a la moderation et fausse tout comptage.
    await expect(
      pool.query(
        `insert into crisis_flags (target_kind, target_id, signals)
         values ('entree', gen_random_uuid(), array[]::text[])`
      )
    ).rejects.toThrow()
  })

  it('garde la trace du signal apres la disparition de ce qu il visait', async () => {
    // La purge a 90 jours efface le contenu partage. Une cle etrangere en cascade
    // effacerait avec lui l'historique des signaux, c'est-a-dire la seule mesure
    // dont dispose la moderation pour savoir si elle sature.
    const compte = await pool.query<{ id: string }>(
      `insert into accounts (recovery_prefix, recovery_hash) values ('beef0003', 'x')
       returning id`
    )
    const entree = await pool.query<{ id: string }>(
      `insert into journal_entries (author_id, body) values ($1, 'texte') returning id`,
      [compte.rows[0]?.id as string]
    )
    const cible = entree.rows[0]?.id as string
    await pool.query(
      `insert into crisis_flags (target_kind, target_id, signals)
       values ('entree', $1, array['intention-explicite'])`,
      [cible]
    )

    await pool.query('delete from journal_entries where id = $1', [cible])

    const trace = await pool.query('select 1 from crisis_flags where target_id = $1', [cible])
    expect(trace.rowCount).toBe(1)
  })

  it('est idempotente : une seconde execution n applique rien', async () => {
    expect(await migrate(pool)).toBe(SCHEMA_VERSION)
    expect(await readSchemaVersion(pool)).toBe(SCHEMA_VERSION)
  })
})

const EXISTANT = 'test_migrations_existant'

suite('sur des donnees ecrites avant la migration', () => {
  let pool: Pool

  beforeAll(async () => {
    pool = testPool(EXISTANT)
    await resetSchema(pool, EXISTANT)
  })

  afterAll(async () => {
    await pool.end()
  })

  it('donne un profil aux comptes crees avant que la colonne existe', async () => {
    // Le scenario reel : la base tourne deja en v1, des comptes y sont, et la v2
    // arrive. Une colonne ajoutee est vide sur l'existant - ici elle ne doit pas
    // l'etre, sinon la lecture tomberait sur du NULL en production alors que tous
    // les tests partis d'une base neuve passeraient.
    await migrate(
      pool,
      MIGRATIONS.filter((migration) => migration.version <= 1)
    )
    await pool.query(
      "insert into accounts (recovery_prefix, recovery_hash) values ('feed0001', 'x')"
    )

    expect(await migrate(pool)).toBe(SCHEMA_VERSION)

    const result = await pool.query<{ profile_type: string }>(
      "select profile_type from accounts where recovery_prefix = 'feed0001'"
    )
    expect(result.rows[0]?.profile_type).toBe('partage')
  })
})
