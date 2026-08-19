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
  readProfile,
  recoverAccount,
  updateProfile,
} from './accounts.service.js'
import { parseProfileType } from './profile.js'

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

  /** Compte de la session portee par le cookie, ou `null`. */
  const currentAccount = async (request: Request): Promise<string | null> => {
    const token = readCookie(request, SESSION_COOKIE)
    return token === null ? null : findSession(options.pool, token)
  }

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
      response.status(200).json({ connecte: (await currentAccount(request)) !== null })
    })().catch(() => response.status(500).json({ erreur: 'Lecture impossible.' }))
  })

  router.get('/comptes/profil', (request, response) => {
    void (async () => {
      const accountId = await currentAccount(request)
      const profil = accountId === null ? null : await readProfile(options.pool, accountId)
      if (profil === null) {
        // Sans session, ou compte supprime ailleurs entre-temps : dans les deux cas
        // il n'y a pas de profil a montrer, et rien a distinguer pour l'appelant.
        response.status(401).json({ erreur: 'Aucune session.' })
        return
      }
      response.status(200).json({ profil })
    })().catch(() => response.status(500).json({ erreur: 'Lecture impossible.' }))
  })

  router.put('/comptes/profil', (request, response) => {
    void (async () => {
      const demande: unknown = (request.body as Record<string, unknown> | undefined)?.['profil']
      const profil = parseProfileType(demande)
      if (profil === null) {
        // Le serveur est l'autorite sur ces valeurs : un client qui en invente une
        // se voit refuser, il n'obtient pas un repli sur le defaut.
        response.status(400).json({ erreur: 'Profil inconnu.' })
        return
      }

      const accountId = await currentAccount(request)
      const ecrit = accountId === null ? null : await updateProfile(options.pool, accountId, profil)
      if (ecrit === null) {
        response.status(401).json({ erreur: 'Aucune session.' })
        return
      }
      // On rend ce qui est en base, pas ce qui a ete demande.
      response.status(200).json({ profil: ecrit })
    })().catch(() => response.status(500).json({ erreur: 'Enregistrement impossible.' }))
  })

  router.delete('/comptes', (request, response) => {
    void (async () => {
      const token = readCookie(request, SESSION_COOKIE)
      const accountId = await currentAccount(request)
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
