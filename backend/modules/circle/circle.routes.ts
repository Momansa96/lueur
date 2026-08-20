/**
 * Routes du cercle.
 *
 * Le partage est le seul chemin par lequel du texte ecrit par une personne entre
 * en base. Tout y est verifie une seconde fois : les tags, le jour local, la
 * longueur, et surtout le contenu — le client a deja tout controle, et cela ne
 * compte pas.
 */

import { Router, type Request } from 'express'
import type { Pool } from 'pg'
import { isAffinityTag, parseAffinityTags } from '../../../shared/affinity-tags.js'
import {
  RESPONSE_MAX_LENGTH,
  SHARED_BODY_MAX_LENGTH,
  isReportReason,
} from '../../../shared/circle.js'
import { findSession } from '../accounts/accounts.service.js'
import { SESSION_COOKIE, readCookie } from '../accounts/session-cookie.js'
import {
  countNewResponses,
  readFeed,
  readMyEntries,
  reportContent,
  respondToEntry,
  shareEntry,
} from './circle.service.js'
import { parseSharedDay } from './shared-day.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type CircleOptions = {
  readonly pool: Pool
}

/** Messages de refus, tutoyes et sans reproche : ils s'affichent a des gens. */
const TAG_ERRORS: Record<string, string> = {
  'tags-absents': 'Choisis au moins un theme, sinon personne ne verra passer ton entree.',
  'tags-trop-nombreux': 'Trois themes au maximum.',
  'tag-inconnu': 'Un des themes choisis n existe pas.',
  'tags-en-double': 'Un meme theme ne peut etre choisi qu une fois.',
}

export function circleRouter(options: CircleOptions): Router {
  const router = Router()

  const currentAccount = async (request: Request): Promise<string | null> => {
    const token = readCookie(request, SESSION_COOKIE)
    return token === null ? null : findSession(options.pool, token)
  }

  router.post('/cercle/entrees', (request, response) => {
    void (async () => {
      const corps = (request.body ?? {}) as Record<string, unknown>

      const texte = typeof corps['texte'] === 'string' ? corps['texte'].trim() : ''
      if (texte.length === 0) {
        response.status(400).json({ erreur: 'Il n y a rien a partager.' })
        return
      }
      if (texte.length > SHARED_BODY_MAX_LENGTH) {
        response.status(400).json({ erreur: `Ton texte depasse ${SHARED_BODY_MAX_LENGTH} signes.` })
        return
      }

      const tags = parseAffinityTags(corps['tags'])
      if (!tags.ok) {
        response.status(400).json({ erreur: TAG_ERRORS[tags.error] ?? 'Themes invalides.' })
        return
      }

      // Le jour vient du client parce que le fuseau est le sien. Le serveur en
      // verifie la vraisemblance : c'est ce qui empeche d'annoncer une date
      // lointaine pour partager sans limite.
      const jour = parseSharedDay(corps['jour'], new Date())
      if (jour === null) {
        response.status(400).json({ erreur: 'Date de partage invalide.' })
        return
      }

      const authorId = await currentAccount(request)
      if (authorId === null) {
        response.status(401).json({ erreur: 'Aucune session.' })
        return
      }

      const resultat = await shareEntry(options.pool, {
        authorId,
        body: texte,
        tags: tags.tags,
        sharedDay: jour,
      })

      switch (resultat.decision) {
        case 'publiee':
          response.status(201).json({ decision: 'publiee', id: resultat.id })
          return
        case 'crise':
          // 200 et non une erreur : rien n'a echoue. Le garde-fou a fait ce pour
          // quoi il existe, et le client affiche deja la ressource d'aide — il l'a
          // fait avant meme cet appel, sans dependre du reseau.
          response.status(200).json({ decision: 'crise' })
          return
        case 'bloque':
          response.status(200).json({ decision: 'bloque', coordonnees: resultat.contacts })
          return
        case 'quota':
          response.status(429).json({
            decision: 'quota',
            erreur: 'Une entree par jour dans le cercle. Ton texte reste sur ton telephone.',
          })
          return
      }
    })().catch(() => response.status(500).json({ erreur: 'Partage impossible.' }))
  })

  router.get('/cercle/flux', (request, response) => {
    void (async () => {
      const readerId = await currentAccount(request)
      if (readerId === null) {
        response.status(401).json({ erreur: 'Aucune session.' })
        return
      }

      const brut = request.query['themes']
      const themes =
        typeof brut === 'string' && brut.length > 0 ? brut.split(',').map((t) => t.trim()) : []
      // Un theme inconnu dans le filtre est refuse plutot qu'ignore : l'ignorer
      // rendrait tout le flux, et la personne croirait lire un flux filtre.
      if (!themes.every(isAffinityTag)) {
        response.status(400).json({ erreur: 'Theme de filtre inconnu.' })
        return
      }

      const page = Number(request.query['page'] ?? 1)
      if (!Number.isInteger(page) || page < 1) {
        response.status(400).json({ erreur: 'Page invalide.' })
        return
      }

      response.status(200).json(await readFeed(options.pool, { readerId, tags: themes, page }))
    })().catch(() => response.status(500).json({ erreur: 'Lecture impossible.' }))
  })

  router.post('/cercle/entrees/:id/reponses', (request, response) => {
    void (async () => {
      const entryId = request.params['id'] ?? ''
      if (!UUID.test(entryId)) {
        // Un identifiant qui n'est pas un UUID ferait echouer la requete cote base
        // et sortirait en 500, alors que c'est simplement une entree qui n'existe
        // pas.
        response.status(404).json({ erreur: 'Cette entree n existe plus.' })
        return
      }

      const corps = (request.body ?? {}) as Record<string, unknown>
      const texte = typeof corps['texte'] === 'string' ? corps['texte'].trim() : ''
      if (texte.length === 0) {
        response.status(400).json({ erreur: 'Il n y a rien a envoyer.' })
        return
      }
      if (texte.length > RESPONSE_MAX_LENGTH) {
        response.status(400).json({ erreur: `Ta reponse depasse ${RESPONSE_MAX_LENGTH} signes.` })
        return
      }

      const authorId = await currentAccount(request)
      if (authorId === null) {
        response.status(401).json({ erreur: 'Aucune session.' })
        return
      }

      const resultat = await respondToEntry(options.pool, { entryId, authorId, body: texte })
      switch (resultat.decision) {
        case 'publiee':
          response.status(201).json({ decision: 'publiee' })
          return
        case 'en_revue':
          // Dit tel quel a la personne : la promesse de relecture est affichee sur
          // l'ecran de profil depuis le jalon 2, la taire ici la ferait mentir.
          response.status(201).json({
            decision: 'en_revue',
            message: 'Tes premieres reponses sont relues avant d etre transmises.',
          })
          return
        case 'crise':
          response.status(200).json({ decision: 'crise' })
          return
        case 'bloque':
          response.status(200).json({ decision: 'bloque', coordonnees: resultat.contacts })
          return
        case 'introuvable':
          response.status(404).json({ erreur: 'Cette entree n est plus la.' })
          return
        case 'sienne':
          response.status(403).json({ erreur: 'C est ta propre entree.' })
          return
        case 'complet':
          response.status(409).json({
            decision: 'complet',
            erreur: 'Cette entree a deja recu toutes ses reponses.',
          })
          return
        case 'deja':
          response
            .status(409)
            .json({ decision: 'deja', erreur: 'Tu as deja repondu a cette entree.' })
          return
      }
    })().catch(() => response.status(500).json({ erreur: 'Envoi impossible.' }))
  })

  router.get('/cercle/mes-entrees', (request, response) => {
    void (async () => {
      const authorId = await currentAccount(request)
      if (authorId === null) {
        response.status(401).json({ erreur: 'Aucune session.' })
        return
      }
      response.status(200).json({ entrees: await readMyEntries(options.pool, authorId) })
    })().catch(() => response.status(500).json({ erreur: 'Lecture impossible.' }))
  })

  router.post('/cercle/signalements', (request, response) => {
    void (async () => {
      const corps = (request.body ?? {}) as Record<string, unknown>
      const cible = corps['cible']
      const id = typeof corps['id'] === 'string' ? corps['id'] : ''
      if ((cible !== 'entree' && cible !== 'reponse') || !UUID.test(id)) {
        response.status(400).json({ erreur: 'Cible de signalement invalide.' })
        return
      }
      // Motif pris dans une liste fermee : un motif ecrit a la main atterrirait
      // tel quel dans la file de moderation, avec ce qu'il transporte.
      if (!isReportReason(corps['motif'])) {
        response.status(400).json({ erreur: 'Motif inconnu.' })
        return
      }

      const reporterId = await currentAccount(request)
      if (reporterId === null) {
        response.status(401).json({ erreur: 'Aucune session.' })
        return
      }

      const resultat = await reportContent(options.pool, {
        reporterId,
        targetKind: cible,
        targetId: id,
        reason: corps['motif'],
      })
      if (resultat === 'introuvable') {
        response.status(404).json({ erreur: 'Ce contenu n est plus la.' })
        return
      }
      // 200 dans les deux cas restants : la personne a signale, et elle n'a pas a
      // savoir si sa premiere tentative avait abouti. Le message, lui, ne ment pas.
      response.status(200).json({
        decision: resultat,
        message:
          resultat === 'deja'
            ? 'Tu avais deja signale ce contenu. Il est dans la file.'
            : 'C est signale. Une personne le relira, aussi vite que possible.',
      })
    })().catch(() => response.status(500).json({ erreur: 'Signalement impossible.' }))
  })

  router.get('/cercle/reponses', (request, response) => {
    void (async () => {
      const authorId = await currentAccount(request)
      if (authorId === null) {
        response.status(401).json({ erreur: 'Aucune session.' })
        return
      }

      // Une date illisible vaut « depuis toujours », et non un refus : au pire la
      // personne apprend une seconde fois qu'on lui a repondu, ce qui se repare
      // tout seul. Un 400 la priverait de l'information sans qu'elle le sache.
      const brut = request.query['depuis']
      const parsee = typeof brut === 'string' ? Date.parse(brut) : Number.NaN
      const depuis = Number.isNaN(parsee) ? null : new Date(parsee)

      response.status(200).json(await countNewResponses(options.pool, authorId, depuis))
    })().catch(() => response.status(500).json({ erreur: 'Lecture impossible.' }))
  })

  return router
}
