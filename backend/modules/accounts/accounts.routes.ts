/**
 * Routes des comptes.
 *
 * La liste de mots est injectee a la construction : rien ici ne depend d'une liste
 * particuliere, et les tests peuvent eprouver le chemin complet sans embarquer les
 * 2048 mots reels.
 */

import { Router, type Request } from 'express'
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
import { coversAllDocuments, parseConsents, readConsents, recordConsents } from './consents.js'
import { SESSION_COOKIE, readCookie, setSessionCookie } from './session-cookie.js'

export { SESSION_COOKIE }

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

export function accountsRouter(options: AccountsOptions): Router {
  const router = Router()

  /** Compte de la session portee par le cookie, ou `null`. */
  const currentAccount = async (request: Request): Promise<string | null> => {
    const token = readCookie(request, SESSION_COOKIE)
    return token === null ? null : findSession(options.pool, token)
  }

  router.post('/comptes', (request, response) => {
    void (async () => {
      // Champ optionnel, et volontairement : une application deja installee ne
      // l'envoie pas, et la rejeter casserait la creation de compte pour elle (§9
      // du plan). Le client a jour l'envoie toujours ; le serveur enregistre ce
      // qu'il recoit. Un compte sans preuve est un compte qu'on redemandera.
      const demandes = (request.body as Record<string, unknown> | undefined)?.['consentements']
      const consentements = demandes === undefined ? null : parseConsents(demandes)
      if (
        demandes !== undefined &&
        (consentements === null || !coversAllDocuments(consentements))
      ) {
        response.status(400).json({ erreur: 'Consentement incomplet.' })
        return
      }

      const { code, session } = await createAccount(options.pool, options.words)
      if (consentements !== null) {
        await recordConsents(options.pool, session.accountId, consentements, 'inscription')
      }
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

  router.get('/comptes/consentements', (request, response) => {
    void (async () => {
      const accountId = await currentAccount(request)
      if (accountId === null) {
        response.status(401).json({ erreur: 'Aucune session.' })
        return
      }
      // Rendre la preuve a la personne qu'elle concerne : sans cela, elle ne peut
      // pas verifier a quoi elle a consenti, ce qui vide le consentement de son sens.
      response.status(200).json({ consentements: await readConsents(options.pool, accountId) })
    })().catch(() => response.status(500).json({ erreur: 'Lecture impossible.' }))
  })

  router.post('/comptes/consentements', (request, response) => {
    void (async () => {
      const consentements = parseConsents(
        (request.body as Record<string, unknown> | undefined)?.['consentements']
      )
      if (consentements === null || !coversAllDocuments(consentements)) {
        response.status(400).json({ erreur: 'Consentement incomplet.' })
        return
      }

      const accountId = await currentAccount(request)
      if (accountId === null) {
        response.status(401).json({ erreur: 'Aucune session.' })
        return
      }

      // Appel separe, pour la reprise : le jour ou une version change, on redemande
      // l'accord sans recreer de compte. C'est aussi ce qui permet de rattraper un
      // compte cree par une version de l'application qui n'envoyait rien.
      await recordConsents(options.pool, accountId, consentements, 'mise-a-jour')
      response.status(200).json({ consentements: await readConsents(options.pool, accountId) })
    })().catch(() => response.status(500).json({ erreur: 'Enregistrement impossible.' }))
  })

  return router
}
