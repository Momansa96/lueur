/**
 * Routes des comptes.
 *
 * La liste de mots est injectee a la construction : rien ici ne depend d'une liste
 * particuliere, et les tests peuvent eprouver le chemin complet sans embarquer les
 * 2048 mots reels.
 */

import { Router, type Request, type Response } from 'express'
import type { Pool } from 'pg'
import {
  closeSession,
  createAccount,
  deleteAccount,
  findSession,
  recoverAccount,
} from './accounts.service'

export const SESSION_COOKIE = 'lueur_session'

/**
 * Message unique de tout echec de recuperation.
 *
 * Il ne dit ni si le prefixe existe, ni si le format est bon, ni si la limitation
 * s'est declenchee. Corps identique, et le service garantit deja un temps de
 * reponse identique.
 */
const RECOVERY_FAILURE = 'Ce code ne correspond a aucun compte.'

export type AccountsOptions = {
  readonly pool: Pool
  readonly words: readonly string[]
  readonly secureCookies: boolean
}

function readCookie(request: Request, name: string): string | null {
  // Un analyseur de cookies complet serait une dependance pour une ligne.
  const header = request.headers.cookie
  if (header === undefined) return null
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return null
}

function setSessionCookie(response: Response, token: string, secure: boolean): void {
  // httpOnly : IndexedDB est lisible par tout script de la page, un jeton qui y
  // dormirait serait expose a la moindre faille XSS sans etre revocable (§2.4 de
  // la revue). SameSite=Strict : rien de ce produit ne se declenche depuis un
  // autre site.
  response.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure,
    path: '/',
    maxAge: 400 * 24 * 60 * 60 * 1000,
  })
}

export function accountsRouter(options: AccountsOptions): Router {
  const router = Router()

  router.post('/comptes', (_request, response) => {
    void (async () => {
      const { code, session } = await createAccount(options.pool, options.words)
      setSessionCookie(response, session.token, options.secureCookies)
      // Le code n'est rendu qu'ici, une seule fois. Il n'est ni relisible ni
      // renvoyable : le stocker en clair reviendrait a supprimer le hachage.
      response.status(201).json({ code })
    })().catch(() => response.status(500).json({ erreur: 'Creation impossible.' }))
  })

  router.post('/comptes/recuperation', (request, response) => {
    void (async () => {
      const saisie: unknown = (request.body as Record<string, unknown> | undefined)?.['code']
      const session = await recoverAccount(options.pool, typeof saisie === 'string' ? saisie : '')
      if (session === null) {
        response.status(401).json({ erreur: RECOVERY_FAILURE })
        return
      }
      setSessionCookie(response, session.token, options.secureCookies)
      response.status(200).json({ ok: true })
    })().catch(() => response.status(401).json({ erreur: RECOVERY_FAILURE }))
  })

  router.get('/session', (request, response) => {
    void (async () => {
      const token = readCookie(request, SESSION_COOKIE)
      const accountId = token === null ? null : await findSession(options.pool, token)
      response.status(200).json({ connecte: accountId !== null })
    })().catch(() => response.status(500).json({ erreur: 'Lecture impossible.' }))
  })

  router.delete('/comptes', (request, response) => {
    void (async () => {
      const token = readCookie(request, SESSION_COOKIE)
      const accountId = token === null ? null : await findSession(options.pool, token)
      if (accountId === null) {
        response.status(401).json({ erreur: 'Aucune session.' })
        return
      }
      await deleteAccount(options.pool, accountId)
      if (token !== null) await closeSession(options.pool, token)
      response.clearCookie(SESSION_COOKIE, { path: '/' })
      response.status(204).end()
    })().catch(() => response.status(500).json({ erreur: 'Suppression impossible.' }))
  })

  return router
}
