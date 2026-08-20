/**
 * Purge du contenu partage a 90 jours.
 *
 * **Elle ne touche que ce qui a ete partage.** Ni le journal prive, qui n'est de
 * toute facon pas ici (D-001), ni un compte, ni l'historique des signaux. Un
 * produit qui supprimerait un compte au motif que son contenu a expire ferait
 * disparaitre quelqu'un pour cause d'anciennete.
 *
 * Ce qui survit volontairement a la purge : `crisis_flags` et `reports`. Ils ne
 * portent aucune cle etrangere vers leur cible, precisement pour cela. La file de
 * moderation affiche alors une ligne sans texte, et c'est le comportement voulu :
 * ce qui n'a jamais ete relu ne doit pas disparaitre du compteur qui declenche la
 * regle de saturation (D-005).
 */

import type { Pool } from 'pg'

/** Duree de conservation du contenu partage. */
export const SHARED_RETENTION_DAYS = 90

export type PurgeReport = {
  readonly entrees: number
  readonly reponses: number
}

export async function purgeSharedContent(pool: Pool, now = new Date()): Promise<PurgeReport> {
  const limite = new Date(now.getTime() - SHARED_RETENTION_DAYS * 86_400_000)

  // Les reponses sont comptees avant, puis emportees par la cascade. Le compte
  // sert au journal d'execution, pas a une decision : un ecart d'une ligne entre
  // le comptage et la suppression n'a aucune consequence.
  const attachees = await pool.query<{ n: number }>(
    `select count(*)::int as n
       from responses r
       join journal_entries e on e.id = r.entry_id
      where e.shared_at < $1`,
    [limite]
  )

  const supprimees = await pool.query('delete from journal_entries where shared_at < $1', [limite])

  return { entrees: supprimees.rowCount ?? 0, reponses: attachees.rows[0]?.n ?? 0 }
}
