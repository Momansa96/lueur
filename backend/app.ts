/**
 * Assemblage de l'application Express.
 *
 * Tout est injecte : le pool et la liste de mots arrivent de l'appelant. Le point
 * d'entree Vercel (`api/index.ts`) est le seul endroit qui lit l'environnement.
 */

import express, { type Express } from 'express'
import type { Pool } from 'pg'
import { accountsRouter } from './modules/accounts/accounts.routes.js'
import { circleRouter } from './modules/circle/circle.routes.js'
import { moderationRouter } from './modules/moderation/moderation.routes.js'

export type AppOptions = {
  readonly pool: Pool
  readonly words: readonly string[]
  readonly secureCookies: boolean
}

export function createApp(options: AppOptions): Express {
  const app = express()
  app.use(express.json({ limit: '16kb' }))
  app.use('/api', accountsRouter(options))
  app.use('/api', circleRouter({ pool: options.pool }))
  // La moderation vit derriere le meme prefixe parce que la reecriture Vercel n'y
  // envoie que /api/... - mais elle ne partage rien d'autre avec l'application :
  // ni lien, ni mention, ni session sans role.
  app.use('/api', moderationRouter({ pool: options.pool }))
  return app
}
