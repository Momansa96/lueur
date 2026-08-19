/**
 * Comptes anonymes : creation, recuperation, suppression.
 *
 * Aucune donnee nominative n'entre ici. Un compte n'existe que pour porter
 * l'historique du cercle ; le journal et l'humeur restent sur l'appareil (D-001),
 * et le code de recuperation ne les rend donc pas.
 */

import { createHash, randomBytes } from 'node:crypto'
import type { Pool } from 'pg'
import {
  generateRecoveryCode,
  hashSecret,
  parseRecoveryCode,
  verifySecret,
} from './recovery-code.js'
import { parseProfileType, type ProfileType } from './profile.js'

/** Au-dela, on refuse - avec le meme message et le meme cout que tout echec. */
const MAX_ATTEMPTS = 10
const ATTEMPT_WINDOW = '15 minutes'

export type Session = { readonly accountId: string; readonly token: string }

function hashToken(token: string): string {
  // Le jeton fait 256 bits d'aleatoire : il n'y a rien a bruteforcer, un condensat
  // rapide suffit. Un scrypt par requete authentifiee couterait sans rien ajouter.
  return createHash('sha256').update(token).digest('hex')
}

async function openSession(pool: Pool, accountId: string): Promise<Session> {
  const token = randomBytes(32).toString('hex')
  await pool.query('insert into sessions (token_hash, account_id) values ($1, $2)', [
    hashToken(token),
    accountId,
  ])
  return { accountId, token }
}

export async function createAccount(
  pool: Pool,
  words: readonly string[]
): Promise<{ code: string; session: Session }> {
  // Le prefixe est unique en base. Une collision est improbable sur 32 bits, mais
  // « improbable » n'est pas « impossible » : on retire plutot que de rendre une
  // erreur a quelqu'un qui cree son compte.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const generated = generateRecoveryCode(words)
    const stored = await hashSecret(generated.secret)
    const inserted = await pool.query<{ id: string }>(
      `insert into accounts (recovery_prefix, recovery_hash) values ($1, $2)
       on conflict (recovery_prefix) do nothing
       returning id`,
      [generated.prefix, stored]
    )
    const row = inserted.rows[0]
    if (row !== undefined) {
      return { code: generated.code, session: await openSession(pool, row.id) }
    }
  }
  throw new Error('LUEUR_PREFIXE_COLLISION : cinq tirages consecutifs deja pris')
}

/**
 * Verifie un code et ouvre une session.
 *
 * Retourne `null` pour **toute** cause d'echec : format invalide, prefixe inconnu,
 * mots faux, trop de tentatives. L'appelant ne peut donc pas produire de message
 * different selon la cause, et le cout en temps est le meme dans tous les cas -
 * un scrypt est execute meme quand aucun compte ne correspond, sans quoi la duree
 * de reponse dirait a un attaquant quels prefixes existent.
 */
export async function recoverAccount(pool: Pool, input: string): Promise<Session | null> {
  const parsed = parseRecoveryCode(input)
  const prefix = parsed?.prefix ?? null

  const account =
    prefix === null
      ? null
      : ((
          await pool.query<{ id: string; recovery_hash: string }>(
            'select id, recovery_hash from accounts where recovery_prefix = $1',
            [prefix]
          )
        ).rows[0] ?? null)

  const throttled = prefix === null ? false : await isThrottled(pool, prefix)

  // Le hachage de reference sert de leurre quand aucun compte ne correspond : il
  // fait payer le meme scrypt, donc le meme temps, a une tentative sur un prefixe
  // inexistant qu'a une tentative sur un prefixe reel.
  const reference = account?.recovery_hash ?? (await decoyHash())
  const matches = await verifySecret(parsed?.secret ?? '', reference)

  const succeeded = matches && account !== null && !throttled
  if (prefix !== null) {
    await pool.query('insert into recovery_attempts (prefix, succeeded) values ($1, $2)', [
      prefix,
      succeeded,
    ])
  }

  if (!succeeded || account === null) return null
  return openSession(pool, account.id)
}

async function isThrottled(pool: Pool, prefix: string): Promise<boolean> {
  const result = await pool.query<{ failures: string }>(
    `select count(*) as failures from recovery_attempts
     where prefix = $1 and not succeeded and attempted_at > now() - interval '${ATTEMPT_WINDOW}'`,
    [prefix]
  )
  return Number(result.rows[0]?.failures ?? 0) >= MAX_ATTEMPTS
}

let decoy: Promise<string> | undefined
function decoyHash(): Promise<string> {
  // Calcule une fois par instance, sur un secret jete : il ne verifie jamais rien,
  // il ne sert qu'a consommer le meme temps.
  const existing = decoy
  if (existing !== undefined) return existing
  const created = hashSecret(randomBytes(32).toString('hex'))
  decoy = created
  return created
}

export async function findSession(pool: Pool, token: string): Promise<string | null> {
  const result = await pool.query<{ account_id: string }>(
    `update sessions set last_seen_at = now() where token_hash = $1 returning account_id`,
    [hashToken(token)]
  )
  return result.rows[0]?.account_id ?? null
}

export async function closeSession(pool: Pool, token: string): Promise<void> {
  await pool.query('delete from sessions where token_hash = $1', [hashToken(token)])
}

/**
 * Supprime le compte et tout ce qui en depend.
 *
 * Les sessions partent par cascade. Les tentatives de recuperation sont conservees
 * - elles ne portent qu'un prefixe, jamais un secret, et les effacer ouvrirait une
 * fenetre ou l'on recree un compte pour remettre son compteur a zero.
 */
export async function deleteAccount(pool: Pool, accountId: string): Promise<void> {
  await pool.query('delete from accounts where id = $1', [accountId])
}

/**
 * Lit le profil d'un compte. `null` si le compte n'existe plus.
 *
 * Une valeur illisible n'est pas remplacee par le defaut : quelqu'un qui s'est
 * declare Oreille verrait « Je traverse quelque chose » coche sans avoir rien
 * change. On echoue, avec un motif greppable.
 */
export async function readProfile(pool: Pool, accountId: string): Promise<ProfileType | null> {
  const result = await pool.query<{ profile_type: string }>(
    'select profile_type from accounts where id = $1',
    [accountId]
  )
  const stored = result.rows[0]?.profile_type
  if (stored === undefined) return null

  const profile = parseProfileType(stored)
  if (profile === null) throw new Error(`LUEUR_PROFIL_INCONNU : ${stored}`)
  return profile
}

/**
 * Ecrit le profil et rend ce qui est reellement en base.
 *
 * `returning` plutot qu'un booleen : l'appelant confirme a la personne la valeur
 * enregistree, pas celle qu'il a demandee.
 */
export async function updateProfile(
  pool: Pool,
  accountId: string,
  profile: ProfileType
): Promise<ProfileType | null> {
  const result = await pool.query<{ profile_type: string }>(
    'update accounts set profile_type = $2 where id = $1 returning profile_type',
    [accountId, profile]
  )
  const stored = result.rows[0]?.profile_type
  if (stored === undefined) return null

  const written = parseProfileType(stored)
  if (written === null) throw new Error(`LUEUR_PROFIL_INCONNU : ${stored}`)
  return written
}
