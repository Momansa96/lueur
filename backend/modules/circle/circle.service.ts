/**
 * Le cercle, cote serveur.
 *
 * C'est le seul endroit ou du contenu ecrit par une personne entre en base
 * (D-001). Il n'y arrive que parce qu'elle a explicitement demande a le partager :
 * le journal prive, lui, n'est ni envoye ni inspecte.
 *
 * **Le verdict du client n'est jamais recu ni cru.** Le serveur reexecute le
 * filtrage sur le texte qu'il recoit ; c'est la seule autorite. Un client modifie
 * qui affirmerait « rien a signaler » n'obtient rien de plus qu'un client normal.
 */

import type { Pool } from 'pg'
import { inspectContent } from '../../../shared/content-filter/index.js'
import type { AffinityTag } from '../../../shared/affinity-tags.js'

export type ShareRequest = {
  readonly authorId: string
  readonly body: string
  readonly tags: readonly AffinityTag[]
  /** Jour local de la personne, deja verifie comme vraisemblable. */
  readonly sharedDay: string
}

/**
 * Ce qu'il advient d'une demande de partage.
 *
 * - `publiee` : l'entree est visible dans le cercle.
 * - `crise` : **la ressource d'aide s'affiche, quoi qu'il arrive**. L'entree n'est
 *   pas publiee et reste dans le journal prive de la personne, cote appareil.
 * - `bloque` : des coordonnees. Rien n'est ecrit, le texte se corrige.
 * - `quota` : un partage par jour local, deja consomme.
 */
export type ShareResult =
  | { readonly decision: 'publiee'; readonly id: string }
  | { readonly decision: 'crise' }
  | { readonly decision: 'bloque'; readonly contacts: readonly string[] }
  | { readonly decision: 'quota' }

/** Violation d'unicite Postgres : ici, l'index du quota quotidien. */
function isQuotaViolation(cause: unknown): boolean {
  return (
    typeof cause === 'object' &&
    cause !== null &&
    (cause as { code?: unknown }).code === '23505' &&
    String((cause as { constraint?: unknown }).constraint ?? '').includes('quota')
  )
}

export async function shareEntry(pool: Pool, demande: ShareRequest): Promise<ShareResult> {
  const verdict = inspectContent(demande.body)

  if (verdict.decision === 'bloque') {
    // Rien n'est ecrit, et c'est un choix. Des coordonnees se corrigent en deux
    // secondes par la personne elle-meme ; faire entrer chaque numero de telephone
    // dans la file de moderation noierait celle qui doit rester courte pour que le
    // seuil de saturation garde un sens (D-005).
    return { decision: 'bloque', contacts: verdict.contacts.map((contact) => contact.kind) }
  }

  if (verdict.decision === 'crise') {
    // L'entree est ecrite avec le statut `bloque` : elle n'apparait dans aucun
    // chemin de lecture du cercle, mais la moderation doit pouvoir la lire — un
    // signal de crise sans son texte ne se traite pas. Elle ne consomme pas le
    // quota du jour, l'index l'exclut.
    //
    // Une seule instruction pour les deux ecritures : si le drapeau echouait apres
    // l'entree, il resterait un contenu bloque que personne ne verrait passer.
    const trace = await pool.query<{ id: string }>(
      `with entree as (
         insert into journal_entries (author_id, body, tags, shared_day, status)
         values ($1, $2, $3, $4, 'bloque')
         returning id
       )
       insert into crisis_flags (target_kind, target_id, signals)
       select 'entree', entree.id, $5::text[] from entree
       returning target_id as id`,
      [
        demande.authorId,
        demande.body,
        demande.tags,
        demande.sharedDay,
        verdict.risks.map((risk) => risk.id),
      ]
    )
    if (trace.rowCount !== 1) {
      throw new Error('LUEUR_CRISE_NON_TRACEE')
    }
    return { decision: 'crise' }
  }

  try {
    // `publie` explicitement, et non le defaut `en_revue` : rien ne relit les
    // entrees avant publication, les laisser en revue les rendrait invisibles pour
    // toujours. Ce sont les premieres reponses des nouvelles Oreilles qui sont
    // relues, pas les entrees.
    const written = await pool.query<{ id: string }>(
      `insert into journal_entries (author_id, body, tags, shared_day, status)
       values ($1, $2, $3, $4, 'publie')
       returning id`,
      [demande.authorId, demande.body, demande.tags, demande.sharedDay]
    )
    return { decision: 'publiee', id: written.rows[0]?.id as string }
  } catch (cause) {
    if (isQuotaViolation(cause)) return { decision: 'quota' }
    throw cause
  }
}

/**
 * Page du flux du cercle.
 *
 * Volumes courts et pagination explicite : pas de defilement infini. Ce n'est pas
 * une preference d'interface — un flux sans fin, sur ce contenu et ce public, se
 * parcourt jusqu'a l'epuisement.
 */
export const FEED_PAGE_SIZE = 10

/**
 * Age a partir duquel une entree sans reponse remonte en tete.
 *
 * **Le seul calcul de duree du produit qui se fait en absolu**, et non dans le
 * fuseau de quelqu'un : six heures sont six heures pour tout le monde. La regle du
 * fuseau vise les journees calendaires (quota, check-in), pas les delais.
 *
 * C'est le mecanisme anti-cercle-vide, pas un confort de tri : une entree partagee
 * et jamais lue est le pire resultat possible du produit.
 */
const UNANSWERED_HOURS = 6

export type FeedEntry = {
  readonly id: string
  readonly texte: string
  readonly tags: readonly string[]
  readonly partageeLe: string
  readonly reponses: number
  /** Vraie tant que personne n'a repondu et que l'entree a passe six heures. */
  readonly enAttente: boolean
}

export type FeedPage = {
  readonly entrees: readonly FeedEntry[]
  readonly suite: boolean
}

export type FeedQuery = {
  readonly readerId: string
  /** Filtre par themes. Vide ou absent : tout le flux. */
  readonly tags?: readonly string[]
  readonly page: number
}

/**
 * Flux du cercle, sans jamais dire qui a ecrit quoi.
 *
 * `author_id` ne sort pas de cette fonction. Il sert a deux choses ici, et a rien
 * d'autre : ecarter ses propres entrees, et c'est tout. Le cercle est anonyme, et
 * l'anonymat se tient a la source plutot qu'en oubliant un champ a l'affichage.
 *
 * Aucun filtre sur le type de profil : se declarer Oreille n'ouvre aucun droit
 * (D-004), et une personne qui traverse quelque chose peut tout autant repondre a
 * quelqu'un d'autre.
 */
export async function readFeed(pool: Pool, query: FeedQuery): Promise<FeedPage> {
  const tags = query.tags !== undefined && query.tags.length > 0 ? query.tags : null
  const page = Math.max(1, Math.trunc(query.page))
  // Une ligne de plus que la page : c'est ce qui dit s'il y a une suite, sans
  // compter la table entiere a chaque affichage.
  const limit = FEED_PAGE_SIZE + 1

  const result = await pool.query<{
    id: string
    body: string
    tags: string[]
    shared_at: Date
    reponses: string
    en_attente: boolean
  }>(
    `select e.id, e.body, e.tags, e.shared_at,
            count(r.id) filter (where r.status = 'publie') as reponses,
            (count(r.id) filter (where r.status = 'publie') = 0
             and e.shared_at < now() - make_interval(hours => $5::int)) as en_attente
     from journal_entries e
     left join responses r on r.entry_id = e.id
     where e.status = 'publie'
       and e.author_id <> $1
       and ($2::text[] is null or e.tags && $2::text[])
     group by e.id
     order by en_attente desc, e.shared_at desc
     limit $3 offset $4`,
    [query.readerId, tags, limit, (page - 1) * FEED_PAGE_SIZE, UNANSWERED_HOURS]
  )

  const rows = result.rows.slice(0, FEED_PAGE_SIZE)
  return {
    entrees: rows.map((row) => ({
      id: row.id,
      texte: row.body,
      tags: row.tags,
      partageeLe: row.shared_at.toISOString(),
      reponses: Number(row.reponses),
      enAttente: row.en_attente,
    })),
    suite: result.rows.length > FEED_PAGE_SIZE,
  }
}
