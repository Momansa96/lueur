/**
 * Pool Postgres, partage entre invocations.
 *
 * Sur Vercel, une fonction est reveillee puis reutilisee pour plusieurs requetes
 * avant d'etre recyclee. Creer un pool par requete epuiserait les connexions de
 * Neon en quelques minutes ; le garder au niveau du module le fait survivre aux
 * invocations qui se partagent la meme instance.
 *
 * La chaine de connexion doit etre celle qui contient `-pooler` : le pool de ce
 * processus ne protege que ses propres invocations, pas les dizaines d'instances
 * que Vercel peut demarrer en parallele.
 */

import { Pool } from 'pg'
import { readConfig } from '../config/env.js'

let pool: Pool | undefined

export function getPool(): Pool {
  if (pool === undefined) {
    pool = new Pool({
      connectionString: readConfig().databaseUrl,
      // Une instance serverless traite une requete a la fois : au-dela de quelques
      // connexions, on ne fait qu'immobiliser des slots chez Neon.
      max: 3,
      idleTimeoutMillis: 10_000,
    })
  }
  return pool
}

/** Ferme le pool. Utile aux tests et a l'outillage, jamais en requete. */
export async function closePool(): Promise<void> {
  if (pool !== undefined) {
    await pool.end()
    pool = undefined
  }
}
