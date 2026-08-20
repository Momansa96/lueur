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

/**
 * Reponses relues avant d'etre visibles, pour chaque nouvelle Oreille.
 *
 * Ce n'est pas une option : la promesse est **deja affichee** sur l'ecran de
 * profil livre au jalon 2 (D-004). Ouvrir le cercle sans elle ferait mentir cet
 * ecran a des gens qui s'y sont fies.
 *
 * Le compteur ne s'incremente qu'a la publication, jamais a l'envoi : trois
 * reponses ecrites d'affilee ne dispensent de rien tant que personne ne les a
 * relues, sinon il suffirait d'ecrire vite pour passer.
 */
export const FIRST_RESPONSES_REVIEWED = 3

export type RespondRequest = {
  readonly entryId: string
  readonly authorId: string
  readonly body: string
}

/**
 * Ce qu'il advient d'une reponse de soutien.
 *
 * - `publiee` : visible par la personne qui a partage.
 * - `en_revue` : ecrite, invisible tant qu'une personne ne l'a pas relue. C'est
 *   le cas des premieres reponses d'une nouvelle Oreille.
 * - `crise` : la reponse elle-meme porte un signal de risque. **La ressource
 *   d'aide s'affiche a celui qui l'a ecrite** — une Oreille peut aller mal, et
 *   c'est precisement ce que `crisis_flags` sait viser depuis la v3.
 * - `bloque` : des coordonnees.
 * - `introuvable` : l'entree n'existe pas, ou n'est pas publiee.
 * - `sienne` : on ne repond pas a sa propre entree.
 * - `complet` : les trois places sont prises.
 * - `deja` : cette personne a deja repondu a cette entree.
 */
export type RespondResult =
  | { readonly decision: 'publiee'; readonly id: string }
  | { readonly decision: 'en_revue'; readonly id: string }
  | { readonly decision: 'crise' }
  | { readonly decision: 'bloque'; readonly contacts: readonly string[] }
  | { readonly decision: 'introuvable' }
  | { readonly decision: 'sienne' }
  | { readonly decision: 'complet' }
  | { readonly decision: 'deja' }

function uniqueViolation(cause: unknown, index: string): boolean {
  return (
    typeof cause === 'object' &&
    cause !== null &&
    (cause as { code?: unknown }).code === '23505' &&
    String((cause as { constraint?: unknown }).constraint ?? '').includes(index)
  )
}

/**
 * Prend une place libre parmi les trois, ou n'ecrit rien.
 *
 * La place est choisie par la base dans l'instruction qui ecrit, pas relue avant :
 * deux Oreilles simultanees liraient le meme comptage et prendraient la meme
 * place. Ici, la seconde tombe sur l'index unique — d'ou un seul reessai, le temps
 * qu'elle recalcule sur l'etat reel.
 */
async function insertResponse(
  pool: Pool,
  demande: RespondRequest,
  status: 'publie' | 'en_revue' | 'bloque'
): Promise<{ id: string } | 'complet' | 'deja'> {
  for (let essai = 0; essai < 2; essai += 1) {
    try {
      const written = await pool.query<{ id: string }>(
        `insert into responses (entry_id, author_id, body, slot, status)
         select $1, $2, $3, place, $4
         from generate_series(1, 3) as place
         where place not in (
           select slot from responses where entry_id = $1 and status <> 'bloque'
         )
         order by place
         limit 1
         returning id`,
        [demande.entryId, demande.authorId, demande.body, status]
      )
      if (written.rowCount === 0) return 'complet'
      return { id: written.rows[0]?.id as string }
    } catch (cause) {
      if (uniqueViolation(cause, 'une_par_personne')) return 'deja'
      if (!uniqueViolation(cause, 'slot')) throw cause
    }
  }
  return 'complet'
}

export async function respondToEntry(pool: Pool, demande: RespondRequest): Promise<RespondResult> {
  const entree = await pool.query<{ author_id: string }>(
    "select author_id from journal_entries where id = $1 and status = 'publie'",
    [demande.entryId]
  )
  if (entree.rowCount === 0) return { decision: 'introuvable' }
  if (entree.rows[0]?.author_id === demande.authorId) return { decision: 'sienne' }

  const verdict = inspectContent(demande.body)

  if (verdict.decision === 'bloque') {
    return { decision: 'bloque', contacts: verdict.contacts.map((contact) => contact.kind) }
  }

  if (verdict.decision === 'crise') {
    // La reponse est ecrite bloquee et signalee : elle ne parvient pas a la
    // personne qui a partage - lui adresser une detresse serait le contraire du
    // soutien - mais la moderation doit voir passer le signal, et celui qui l'a
    // ecrite a deja la ressource d'aide a l'ecran.
    const posee = await insertResponse(pool, demande, 'bloque')
    if (posee === 'complet' || posee === 'deja') {
      // Le texte n'a pas trouve de place, mais le signal ne se perd pas pour
      // autant : il vise l'entree, faute de reponse a viser.
      await pool.query(
        `insert into crisis_flags (target_kind, target_id, signals)
         values ('entree', $1, $2::text[])`,
        [demande.entryId, verdict.risks.map((risk) => risk.id)]
      )
      return { decision: 'crise' }
    }
    await pool.query(
      `insert into crisis_flags (target_kind, target_id, signals)
       values ('reponse', $1, $2::text[])`,
      [posee.id, verdict.risks.map((risk) => risk.id)]
    )
    return { decision: 'crise' }
  }

  const publiees = await pool.query<{ n: string }>(
    "select count(*) as n from responses where author_id = $1 and status = 'publie'",
    [demande.authorId]
  )
  const relue = Number(publiees.rows[0]?.n ?? 0) < FIRST_RESPONSES_REVIEWED

  const posee = await insertResponse(pool, demande, relue ? 'en_revue' : 'publie')
  if (posee === 'complet') return { decision: 'complet' }
  if (posee === 'deja') return { decision: 'deja' }
  return { decision: relue ? 'en_revue' : 'publiee', id: posee.id }
}

export type MyEntry = {
  readonly id: string
  readonly texte: string
  readonly tags: readonly string[]
  readonly partageeLe: string
  readonly reponses: readonly { readonly texte: string; readonly recueLe: string }[]
}

/**
 * Ce que quelqu'un retrouve de ses propres partages, et les reponses recues.
 *
 * Seules les reponses publiees remontent : une reponse en attente de relecture
 * n'est pas encore une reponse, et une reponse bloquee ne doit jamais arriver a
 * quelqu'un qui a partage quelque chose de difficile.
 *
 * Les entrees bloquees par le garde-fou ne remontent pas non plus. Elles sont
 * restees dans le journal prive de la personne, cote appareil : les lui remontrer
 * ici, sous une etiquette de refus, serait exactement le rejet que le produit
 * s'interdit.
 */
export async function readMyEntries(pool: Pool, authorId: string): Promise<MyEntry[]> {
  const result = await pool.query<{
    id: string
    body: string
    tags: string[]
    shared_at: Date
    reponses: { texte: string; recueLe: string }[] | null
  }>(
    `select e.id, e.body, e.tags, e.shared_at,
            coalesce(
              jsonb_agg(
                jsonb_build_object('texte', r.body, 'recueLe', r.created_at)
                order by r.created_at
              ) filter (where r.id is not null),
              '[]'::jsonb
            ) as reponses
     from journal_entries e
     left join responses r on r.entry_id = e.id and r.status = 'publie'
     where e.author_id = $1 and e.status = 'publie'
     group by e.id
     order by e.shared_at desc`,
    [authorId]
  )

  return result.rows.map((row) => ({
    id: row.id,
    texte: row.body,
    tags: row.tags,
    partageeLe: row.shared_at.toISOString(),
    reponses: row.reponses ?? [],
  }))
}

export type ResponseNews = {
  /** Reponses publiees arrivees depuis la date donnee. */
  readonly nouvelles: number
  /** Date de la plus recente, toutes reponses confondues, ou `null`. */
  readonly derniere: string | null
}

/**
 * De quoi dire a quelqu'un qu'on lui a repondu, sans lui renvoyer ses partages.
 *
 * Deux nombres, quelques octets. L'accueil appelle ceci a l'ouverture ; lui faire
 * rapatrier `mes-entrees` a chaque lancement ferait passer tous ses textes sur des
 * donnees mobiles payees au volume, pour afficher un bandeau d'une ligne.
 *
 * `derniere` porte la date de la plus recente, pas de la plus recente non lue :
 * c'est ce que l'appareil retient comme « vu jusqu'ici », et le calcul du prochain
 * lancement en depend.
 *
 * **Les dates sont tronquees a la milliseconde des deux cotes de la comparaison.**
 * Postgres garde des microsecondes, un `Date` JavaScript s'arrete a la
 * milliseconde : la valeur rendue est donc toujours legerement anterieure a la
 * ligne qu'elle designe, et sans troncature elle resterait eternellement « plus
 * ancienne » qu'elle-meme. La personne reapprendrait la meme reponse a chaque
 * ouverture, ce qui n'est pas une notification mais un harcelement.
 */
export async function countNewResponses(
  pool: Pool,
  authorId: string,
  since: Date | null
): Promise<ResponseNews> {
  const result = await pool.query<{ nouvelles: string; derniere: Date | null }>(
    `select count(*) filter (
              where $2::timestamptz is null
                 or date_trunc('milliseconds', r.created_at) > $2::timestamptz
            ) as nouvelles,
            max(date_trunc('milliseconds', r.created_at)) as derniere
       from responses r
       join journal_entries e on e.id = r.entry_id
      where e.author_id = $1 and r.status = 'publie'`,
    [authorId, since]
  )

  return {
    nouvelles: Number(result.rows[0]?.nouvelles ?? 0),
    derniere: result.rows[0]?.derniere?.toISOString() ?? null,
  }
}

export type ReportRequest = {
  readonly reporterId: string
  readonly targetKind: 'entree' | 'reponse'
  readonly targetId: string
  readonly reason: string
}

/**
 * Ce qu'il advient d'un signalement.
 *
 * `deja` n'est pas une erreur : la personne a bien signale, une seconde fois. Le
 * lui dire est plus honnete que de faire semblant d'enregistrer — et une seconde
 * ligne ne doit pas peser deux fois dans la file, sinon la file se pilote depuis
 * l'exterieur.
 */
export type ReportResult = 'enregistre' | 'deja' | 'introuvable'

export async function reportContent(pool: Pool, demande: ReportRequest): Promise<ReportResult> {
  // La cible est verifiee : un signalement sur rien remplit la file de lignes
  // qu'aucune personne ne peut traiter, et fausse le compteur de saturation.
  const table = demande.targetKind === 'entree' ? 'journal_entries' : 'responses'
  const cible = await pool.query(`select 1 from ${table} where id = $1`, [demande.targetId])
  if (cible.rowCount === 0) return 'introuvable'

  try {
    await pool.query(
      `insert into reports (reporter_id, target_kind, target_id, reason)
       values ($1, $2, $3, $4)`,
      [demande.reporterId, demande.targetKind, demande.targetId, demande.reason]
    )
    return 'enregistre'
  } catch (cause) {
    if (uniqueViolation(cause, 'reports_unique_par_signaleur')) return 'deja'
    throw cause
  }
}
