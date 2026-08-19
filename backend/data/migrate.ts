/**
 * Execution des migrations.
 *
 * La version appliquee vit dans une table du schema, pas dans un fichier : c'est
 * la base elle-meme qui doit dire ou elle en est, sinon un deploiement sur une
 * base restauree repart d'une hypothese fausse.
 *
 * Un echec remonte. Le tolerer au demarrage peut se defendre ; le taire, jamais.
 */

import type { Pool } from 'pg'
import { MIGRATIONS, migrationsToApply, type Migration } from './migrations.js'

const VERSION_TABLE = `
  create table if not exists schema_version (
    id boolean primary key default true,
    version integer not null,
    constraint schema_version_singleton check (id)
  )
`

export async function readSchemaVersion(pool: Pool): Promise<number> {
  await pool.query(VERSION_TABLE)
  const result = await pool.query<{ version: number }>('select version from schema_version')
  return result.rows[0]?.version ?? 0
}

export async function migrate(
  pool: Pool,
  migrations: readonly Migration[] = MIGRATIONS
): Promise<number> {
  const applied = await readSchemaVersion(pool)
  const pending = migrationsToApply(applied, migrations)

  for (const migration of pending) {
    const client = await pool.connect()
    try {
      await client.query('begin')
      await client.query(migration.sql)
      await client.query(
        `insert into schema_version (id, version) values (true, $1)
         on conflict (id) do update set version = excluded.version`,
        [migration.version]
      )
      await client.query('commit')
    } catch (cause) {
      await client.query('rollback')
      // Motif stable et greppable : une alerte peut s'y accrocher.
      throw new Error(`LUEUR_MIGRATION_ECHEC v${migration.version} (${migration.label})`, {
        cause,
      })
    } finally {
      client.release()
    }
  }

  return pending.at(-1)?.version ?? applied
}
