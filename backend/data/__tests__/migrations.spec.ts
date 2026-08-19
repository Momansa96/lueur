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
import { Pool } from 'pg'
import { migrate, readSchemaVersion } from '../migrate'
import { MIGRATIONS, SCHEMA_VERSION, migrationsToApply } from '../migrations'

const url = process.env['TEST_DATABASE_URL']
const suite = url === undefined ? describe.skip : describe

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
    pool = new Pool({ connectionString: url })
    // Chaque execution repart d'une base vide : sinon le premier passage teste la
    // creation et les suivants ne testent plus rien.
    await pool.query('drop schema public cascade; create schema public')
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
    const result = await pool.query<{ table_name: string }>(
      `select table_name from information_schema.tables
       where table_schema = 'public' order by table_name`
    )
    expect(result.rows.map((row) => row.table_name)).toEqual([
      'accounts',
      'recovery_attempts',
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

  it('est idempotente : une seconde execution n applique rien', async () => {
    expect(await migrate(pool)).toBe(SCHEMA_VERSION)
    expect(await readSchemaVersion(pool)).toBe(SCHEMA_VERSION)
  })
})
