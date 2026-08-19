/**
 * Moderation : lire la file, agir dessus.
 *
 * « Minimal mais reel, sinon la moderation n'existe pas » (plan §6.4). Reel veut
 * dire : la file se lit vraiment, l'action ecrit vraiment, et l'ecran ne montre
 * jamais autre chose que ce que la base contient.
 *
 * La file melange deux origines qui n'ont pas la meme nature - un signal de crise
 * vient de la detection automatique, un signalement vient d'une personne - mais
 * qui se traitent au meme endroit et dans le meme ordre : la plus ancienne
 * d'abord. Deux files separees produiraient deux retards separes, dont l'un
 * passerait inapercu.
 */

import type { Pool } from 'pg'

export type QueueOrigin = 'crise' | 'signalement'
export type TargetKind = 'entree' | 'reponse'

export type QueueItem = {
  readonly origin: QueueOrigin
  /** Identifiant de la ligne de file, pas de la cible. */
  readonly id: string
  readonly targetKind: TargetKind
  readonly targetId: string
  /** Motifs declenches, ou raison donnee par la personne qui signale. */
  readonly reason: string
  readonly openedAt: Date
  /** Contenu vise, quand il existe encore. Une purge a pu passer avant. */
  readonly body: string | null
  readonly status: string | null
}

export async function isModerator(pool: Pool, accountId: string): Promise<boolean> {
  const result = await pool.query<{ role: string }>('select role from accounts where id = $1', [
    accountId,
  ])
  return result.rows[0]?.role === 'moderation'
}

type QueueRow = {
  origin: QueueOrigin
  id: string
  target_kind: TargetKind
  target_id: string
  reason: string | null
  opened_at: Date
  body: string | null
  status: string | null
}

/**
 * Tout ce qui est ouvert, du plus ancien au plus recent.
 *
 * La jointure est externe a dessein : un signal dont la cible a ete purgee reste
 * dans la file, avec un contenu vide. Le faire disparaitre reviendrait a effacer
 * du compteur ce qui n'a jamais ete traite.
 */
export async function readQueue(pool: Pool): Promise<QueueItem[]> {
  const result = await pool.query<QueueRow>(`
    select 'crise' as origin,
           flag.id::text as id,
           flag.target_kind,
           flag.target_id::text as target_id,
           array_to_string(flag.signals, ', ') as reason,
           flag.detected_at as opened_at,
           entry.body,
           entry.status
      from crisis_flags flag
      left join journal_entries entry
        on flag.target_kind = 'entree' and entry.id = flag.target_id
     where flag.reviewed_at is null
    union all
    select 'signalement' as origin,
           report.id::text as id,
           report.target_kind,
           report.target_id::text as target_id,
           report.reason,
           report.created_at as opened_at,
           entry.body,
           entry.status
      from reports report
      left join journal_entries entry
        on report.target_kind = 'entree' and entry.id = report.target_id
     where report.reviewed_at is null
     order by opened_at asc
  `)

  return result.rows.map((row) => ({
    origin: row.origin,
    id: row.id,
    targetKind: row.target_kind,
    targetId: row.target_id,
    reason: row.reason ?? '',
    openedAt: row.opened_at,
    body: row.body,
    status: row.status,
  }))
}

/** Change le statut d'une entree. Rend le statut reellement ecrit, ou `null`. */
export async function setEntryStatus(
  pool: Pool,
  entryId: string,
  status: 'publie' | 'bloque'
): Promise<string | null> {
  const result = await pool.query<{ status: string }>(
    'update journal_entries set status = $2 where id = $1 returning status',
    [entryId, status]
  )
  return result.rows[0]?.status ?? null
}

/**
 * Marque une ligne de file comme relue.
 *
 * `where reviewed_at is null` : deux clics sur le meme bouton ne doivent pas
 * ecraser la date de la premiere relecture, sinon l'anciennete de la file devient
 * fausse - or c'est elle qui declenche la regle de saturation (D-005).
 */
export async function markReviewed(pool: Pool, origin: QueueOrigin, id: string): Promise<boolean> {
  const table = origin === 'crise' ? 'crisis_flags' : 'reports'
  const result = await pool.query(
    `update ${table} set reviewed_at = now() where id = $1 and reviewed_at is null`,
    [id]
  )
  return result.rowCount === 1
}
