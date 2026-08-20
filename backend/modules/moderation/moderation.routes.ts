/**
 * Routes de moderation, separees du reste de l'application.
 *
 * L'acces ne tient pas a un secret partage mais au compte : une session ouverte
 * par le code de recuperation habituel, plus le role `moderation`. Trois raisons
 * a ce choix - le mecanisme existe et il est eprouve ; il se revoque compte par
 * compte, ce qu'un jeton d'equipe ne permet pas ; et il n'ajoute aucun secret a
 * conserver quelque part.
 *
 * Un visiteur sans le role recoit un 404, pas un 403. Il n'y a rien a gagner a
 * confirmer a un inconnu que l'outil existe a cette adresse.
 */

import { Router, type Request, type Response } from 'express'
import type { Pool } from 'pg'
import { findSession } from '../accounts/accounts.service.js'
import { SESSION_COOKIE, readCookie } from '../accounts/session-cookie.js'
import {
  isModerator,
  markReviewed,
  readQueue,
  setEntryStatus,
  setResponseStatus,
} from './moderation.service.js'
import { renderQueue } from './moderation.view.js'

export type ModerationOptions = {
  readonly pool: Pool
}

export function moderationRouter(options: ModerationOptions): Router {
  const router = Router()

  /** Rend `true` si la requete vient d'une session de moderation. */
  const allowed = async (request: Request): Promise<boolean> => {
    const token = readCookie(request, SESSION_COOKIE)
    if (token === null) return false
    const accountId = await findSession(options.pool, token)
    if (accountId === null) return false
    return isModerator(options.pool, accountId)
  }

  const notFound = (response: Response): void => {
    response.status(404).type('text/plain; charset=utf-8').send('Introuvable.')
  }

  /** Retour a la file apres une action : 303, pour que F5 ne rejoue rien. */
  const backToQueue = (response: Response): void => {
    response.status(303).location('/api/moderation').end()
  }

  router.get('/moderation', (request, response) => {
    void (async () => {
      if (!(await allowed(request))) {
        notFound(response)
        return
      }
      const items = await readQueue(options.pool)
      response.status(200).type('text/html; charset=utf-8').send(renderQueue(items, new Date()))
    })().catch(() => response.status(500).type('text/plain; charset=utf-8').send('Erreur.'))
  })

  router.post('/moderation/entree/:id/:action', (request, response) => {
    void (async () => {
      if (!(await allowed(request))) {
        notFound(response)
        return
      }
      const action = request.params.action
      if (action !== 'masquer' && action !== 'publier') {
        notFound(response)
        return
      }
      await setEntryStatus(
        options.pool,
        request.params.id,
        action === 'masquer' ? 'bloque' : 'publie'
      )
      backToQueue(response)
    })().catch(() => response.status(500).type('text/plain; charset=utf-8').send('Erreur.'))
  })

  router.post('/moderation/reponse/:id/:action', (request, response) => {
    void (async () => {
      if (!(await allowed(request))) {
        notFound(response)
        return
      }
      const action = request.params.action
      if (action !== 'masquer' && action !== 'publier') {
        notFound(response)
        return
      }
      // « Publier » une reponse veut dire la transmettre a la personne qui a
      // partage : c'est ce que le bouton dit a l'ecran, et c'est la seule chose
      // qui sort une relecture de la file.
      await setResponseStatus(
        options.pool,
        request.params.id,
        action === 'masquer' ? 'bloque' : 'publie'
      )
      backToQueue(response)
    })().catch(() => response.status(500).type('text/plain; charset=utf-8').send('Erreur.'))
  })

  router.post('/moderation/:origin/:id/traite', (request, response) => {
    void (async () => {
      if (!(await allowed(request))) {
        notFound(response)
        return
      }
      const origin = request.params.origin
      if (origin !== 'crise' && origin !== 'signalement') {
        notFound(response)
        return
      }
      await markReviewed(options.pool, origin, request.params.id)
      backToQueue(response)
    })().catch(() => response.status(500).type('text/plain; charset=utf-8').send('Erreur.'))
  })

  return router
}
