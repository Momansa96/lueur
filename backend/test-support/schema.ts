/**
 * Support des tests d'integration Postgres.
 *
 * Chaque fichier de test travaille dans **son propre schema**. Vitest execute les
 * fichiers en parallele : deux specs qui videraient `public` toutes les deux se
 * couperaient l'herbe sous le pied, et l'echec ressemblerait a un bug du code
 * teste plutot qu'a une collision de bancs d'essai. C'est arrive.
 */

import { Pool } from 'pg'

export const TEST_DATABASE_URL = process.env['TEST_DATABASE_URL']

/** Pool dont toutes les connexions travaillent dans le schema indique. */
export function testPool(schema: string): Pool {
  return new Pool({
    connectionString: TEST_DATABASE_URL,
    options: `-c search_path=${schema}`,
    max: 2,
  })
}

/** Repart d'un schema vide : sinon le premier passage teste, les suivants non. */
export async function resetSchema(pool: Pool, schema: string): Promise<void> {
  await pool.query(`drop schema if exists ${schema} cascade`)
  await pool.query(`create schema ${schema}`)
}

/** Tables reellement presentes dans le schema, triees. */
export async function tablesIn(pool: Pool, schema: string): Promise<string[]> {
  const result = await pool.query<{ table_name: string }>(
    `select table_name from information_schema.tables
     where table_schema = $1 order by table_name`,
    [schema]
  )
  return result.rows.map((row) => row.table_name)
}
