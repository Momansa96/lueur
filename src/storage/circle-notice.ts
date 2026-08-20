/**
 * Ce que l'appareil retient du cercle : deux valeurs, aucune trace de lecture.
 *
 * `shared` evite d'appeler le serveur a chaque ouverture pour quelqu'un qui n'a
 * jamais rien partage - c'est-a-dire la majorite. Sur des donnees mobiles payees au
 * volume, un appel inutile par lancement se paie vraiment.
 *
 * `lastSeen` est la date de la reponse la plus recente **deja affichee**. Ce n'est
 * pas un journal de consultation : une seule date est gardee, ecrasee a chaque
 * fois. Savoir quand quelqu'un ouvre ses partages, jour apres jour, n'a aucune
 * raison d'exister, meme en local.
 */

import { readPreference, writePreference } from './preferences'
import type { OpenOptions } from './database'

const NOTICE_KEY = 'cercle.notice'

export type CircleNotice = {
  /** Cet appareil a deja partage, ou retrouve des partages apres recuperation. */
  shared: boolean
  /** Date ISO de la derniere reponse vue, ou `null`. */
  lastSeen: string | null
}

export const DEFAULT_NOTICE: CircleNotice = { shared: false, lastSeen: null }

export async function readCircleNotice(options?: OpenOptions): Promise<CircleNotice> {
  const stored = await readPreference<Partial<CircleNotice>>(NOTICE_KEY, options)
  return {
    shared: stored?.shared === true,
    // Une date illisible vaut « rien vu » : au pire la personne reapprend une
    // reponse, ce qui se repare tout seul. Une valeur acceptee au hasard pourrait
    // au contraire masquer definitivement les reponses suivantes.
    lastSeen: typeof stored?.lastSeen === 'string' ? stored.lastSeen : null,
  }
}

export async function writeCircleNotice(
  notice: CircleNotice,
  options?: OpenOptions
): Promise<void> {
  await writePreference(NOTICE_KEY, notice, options)
}

/** Marque l'appareil comme ayant des partages, sans toucher a ce qui a ete vu. */
export async function markShared(options?: OpenOptions): Promise<void> {
  const notice = await readCircleNotice(options)
  if (notice.shared) return
  await writeCircleNotice({ ...notice, shared: true }, options)
}

/**
 * Retient la date de la reponse la plus recente affichee.
 *
 * N'avance jamais a rebours : deux ecrans peuvent lire en parallele, et le plus
 * lent ne doit pas reculer ce que le plus rapide a deja vu.
 */
export async function markResponsesSeen(date: string, options?: OpenOptions): Promise<void> {
  const notice = await readCircleNotice(options)
  if (notice.lastSeen !== null && notice.lastSeen >= date) return
  await writeCircleNotice({ shared: true, lastSeen: date }, options)
}
