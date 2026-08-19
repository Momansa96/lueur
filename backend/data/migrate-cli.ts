/**
 * Application des migrations, en ligne de commande.
 *
 * `npm run migrate` en local, et la meme commande contre Neon au deploiement. Elle
 * affiche ce qu'elle a applique : un deploiement qui ne dit pas quelle version il a
 * posee ne se verifie pas.
 *
 * Sort en code 1 sur echec. Un echec de migration ne doit jamais passer inapercu.
 */

import { getPool, closePool } from './pool.js'
import { migrate, readSchemaVersion } from './migrate.js'
import { SCHEMA_VERSION } from './migrations.js'

async function main(): Promise<void> {
  const pool = getPool()
  const before = await readSchemaVersion(pool)
  const after = await migrate(pool)

  if (before === after) {
    console.log(`Schema deja en v${after}, rien a appliquer.`)
  } else {
    console.log(`Schema migre de v${before} a v${after}.`)
  }

  if (after !== SCHEMA_VERSION) {
    throw new Error(`LUEUR_SCHEMA_INCOMPLET : v${after} au lieu de v${SCHEMA_VERSION}`)
  }
}

main()
  .catch((cause: unknown) => {
    console.error('LUEUR_MIGRATION_ECHEC', cause)
    process.exitCode = 1
  })
  .finally(() => closePool())
