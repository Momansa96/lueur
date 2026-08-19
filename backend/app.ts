/**
 * Assemblage de l'application Express.
 *
 * Tout est injecte : le pool et la liste de mots arrivent de l'appelant. Le point
 * d'entree Vercel (`api/index.ts`) est le seul endroit qui lit l'environnement.
 */

import express, { type Express } from 'express'
import type { Pool } from 'pg'
import { accountsRouter } from './modules/accounts/accounts.routes.js'

export type AppOptions = {
  readonly pool: Pool
  readonly words: readonly string[]
  readonly secureCookies: boolean
}

export function createApp(options: AppOptions): Express {
  const app = express()
  app.use(express.json({ limit: '16kb' }))
  app.use('/api', accountsRouter(options))
  return app
}
