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
