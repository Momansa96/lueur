/**
 * Preuve du consentement.
 *
 * Trois choses s'enregistrent ensemble et n'ont de valeur qu'ensemble : quel
 * document, **quelle version**, et quand. La version est celle qui manque le plus
 * souvent, et c'est celle qui compte : sans elle, on sait que quelqu'un a accepte
 * quelque chose sans savoir quoi, et le jour ou les textes changent la preuve ne
 * prouve plus rien.
 *
 * Le serveur ne valide pas le *contenu* de la version annoncee par le client - il
 * n'a pas les textes. Il enregistre ce qui lui est declare, avec sa date. C'est une
 * limite reelle et assumee : la preuve porte sur l'acceptation, pas sur ce que
 * l'application affichait a ce moment-la. Les textes sont versionnes dans le depot,
 * ce qui permet de retrouver ce que disait la version 1.0.
 */

import type { Pool } from 'pg'

/** Documents acceptables. Recopies ici : le backend ne lit pas `src/`. */
const DOCUMENTS = ['cgu', 'confidentialite'] as const

export type ConsentDocument = (typeof DOCUMENTS)[number]

export type ConsentInput = {
  readonly document: ConsentDocument
  readonly version: string
}

export type ConsentRecord = ConsentInput & {
  readonly acceptedAt: string
  readonly origin: string
}

const VERSION_PATTERN = /^\d{1,3}\.\d{1,3}$/

/**
 * Consentements recevables, ou `null` si l'un d'eux ne l'est pas.
 *
 * Tout ou rien : accepter la moitie d'un lot laisserait un compte a moitie
 * consenti, etat qu'aucun ecran ne sait rattraper.
 */
export function parseConsents(value: unknown): ConsentInput[] | null {
  if (!Array.isArray(value) || value.length === 0) return null

  const consents: ConsentInput[] = []
  for (const candidate of value) {
    const document = (candidate as { document?: unknown } | null)?.document
    const version = (candidate as { version?: unknown } | null)?.version
    if (!DOCUMENTS.includes(document as ConsentDocument)) return null
    if (typeof version !== 'string' || !VERSION_PATTERN.test(version)) return null
    if (consents.some((already) => already.document === document)) return null
    consents.push({ document: document as ConsentDocument, version })
  }
  return consents
}

/** Vrai si les deux documents sont couverts : un compte a moitie consenti n'existe pas. */
export function coversAllDocuments(consents: readonly ConsentInput[]): boolean {
  return DOCUMENTS.every((document) => consents.some((consent) => consent.document === document))
}

/**
 * Enregistre une acceptation. Rejouable sans consequence.
 *
 * `do nothing` sur conflit : reappuyer sur le bouton ne repousse pas la date, et
 * c'est la premiere acceptation qui fait foi. Une date repoussee ferait mentir la
 * preuve exactement le jour ou on en aurait besoin.
 */
export async function recordConsents(
  pool: Pool,
  accountId: string,
  consents: readonly ConsentInput[],
  origin: string
): Promise<void> {
  for (const consent of consents) {
    await pool.query(
      `insert into consents (account_id, document, version, origin)
       values ($1, $2, $3, $4)
       on conflict (account_id, document, version) do nothing`,
      [accountId, consent.document, consent.version, origin]
    )
  }
}

/** Ce qui a ete accepte, du plus recent au plus ancien. */
export async function readConsents(pool: Pool, accountId: string): Promise<ConsentRecord[]> {
  const result = await pool.query<{
    document: ConsentDocument
    version: string
    origin: string
    accepted_at: Date
  }>(
    `select document, version, origin, accepted_at from consents
      where account_id = $1
      order by accepted_at desc`,
    [accountId]
  )
  return result.rows.map((row) => ({
    document: row.document,
    version: row.version,
    origin: row.origin,
    acceptedAt: row.accepted_at.toISOString(),
  }))
}
