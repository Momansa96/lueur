/**
 * Appels au serveur pour le cercle.
 *
 * Le journal ne passe jamais par ici de lui-meme : ce qui part est une **copie
 * explicite** d'une entree locale, demandee par la personne, et le local reste la
 * source (D-001). Rien n'est confirme sur la foi d'une requete partie.
 *
 * **Le filtrage tourne ici avant le reseau**, et c'est ce qui rend le garde-fou
 * independant de la connexion : la ressource d'aide s'affiche meme si l'appel
 * echoue, meme hors ligne. Le serveur refait le meme controle de son cote, comme
 * autorite - une application installee n'est pas mise a jour, et son filtre peut
 * avoir des mois de retard sur le sien.
 */

import { inspectContent } from '../../shared/content-filter'
import type { AffinityTag } from '../../shared/affinity-tags'
import type { ReportReason } from '../../shared/circle'

const BASE = '/api'

export class CircleError extends Error {}

async function call(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${BASE}${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', ...init?.headers },
  })
}

async function message(response: Response, defaut: string): Promise<string> {
  const body: unknown = await response.json().catch(() => null)
  const erreur = (body as { erreur?: unknown } | null)?.erreur
  return typeof erreur === 'string' ? erreur : defaut
}

export type ShareOutcome =
  | { readonly decision: 'publiee' }
  /** Signal de risque : la ressource d'aide s'affiche, rien n'est parti. */
  | { readonly decision: 'crise' }
  | { readonly decision: 'bloque'; readonly coordonnees: readonly string[] }
  | { readonly decision: 'quota' }
  | { readonly decision: 'sans-compte' }
  | { readonly decision: 'refus'; readonly message: string }

/**
 * Partage une entree du journal dans le cercle.
 *
 * Sur un signal de risque, **rien ne part** : l'entree reste dans le journal
 * prive, ou elle etait deja, et l'ecran affiche la ressource d'aide. Envoyer le
 * texte quand meme reviendrait a poser sur un serveur ce que la personne a de plus
 * intime, pour une relecture que personne ne peut transformer en aide - elle est
 * anonyme, il n'existe aucun moyen de la joindre.
 */
export async function shareEntry(
  texte: string,
  tags: readonly AffinityTag[],
  jour: string
): Promise<ShareOutcome> {
  const verdict = inspectContent(texte)
  if (verdict.decision === 'crise') return { decision: 'crise' }
  if (verdict.decision === 'bloque') {
    return { decision: 'bloque', coordonnees: verdict.contacts.map((contact) => contact.kind) }
  }

  const response = await call('/cercle/entrees', {
    method: 'POST',
    body: JSON.stringify({ texte, tags, jour }),
  })

  if (response.status === 401) return { decision: 'sans-compte' }
  if (response.status === 429) return { decision: 'quota' }
  if (response.status === 400) return { decision: 'refus', message: await message(response, '') }
  if (!response.ok) throw new CircleError('Partage impossible')

  const body: unknown = await response.json().catch(() => null)
  const decision = (body as { decision?: unknown } | null)?.decision
  // Le serveur a le dernier mot, y compris quand le filtre local n'avait rien vu :
  // une application installee n'est pas mise a jour, la sienne est plus recente.
  if (decision === 'crise') return { decision: 'crise' }
  if (decision === 'bloque') return { decision: 'bloque', coordonnees: [] }
  if (decision !== 'publiee') throw new CircleError('Reponse du serveur illisible')
  return { decision: 'publiee' }
}

export type FeedEntry = {
  readonly id: string
  readonly texte: string
  readonly tags: readonly string[]
  readonly partageeLe: string
  readonly reponses: number
  readonly enAttente: boolean
}

export type FeedPage = {
  readonly entrees: readonly FeedEntry[]
  readonly suite: boolean
}

/** `null` quand il n'y a pas de session : l'ecran propose alors un compte. */
export async function readFeed(themes: readonly string[], page: number): Promise<FeedPage | null> {
  const query = new URLSearchParams({ page: String(page) })
  if (themes.length > 0) query.set('themes', themes.join(','))

  const response = await call(`/cercle/flux?${query.toString()}`)
  if (response.status === 401) return null
  if (!response.ok) throw new CircleError('Lecture impossible')

  const body: unknown = await response.json().catch(() => null)
  const entrees = (body as { entrees?: unknown } | null)?.entrees
  if (!Array.isArray(entrees)) throw new CircleError('Reponse du serveur illisible')
  return { entrees: entrees as FeedEntry[], suite: (body as { suite?: boolean }).suite === true }
}

export type RespondOutcome =
  | { readonly decision: 'publiee' }
  | { readonly decision: 'en_revue' }
  | { readonly decision: 'crise' }
  | { readonly decision: 'bloque' }
  | { readonly decision: 'sans-compte' }
  | { readonly decision: 'refus'; readonly message: string }

/** Repond a une entree. Meme garde-fou local que le partage, et pour les memes raisons. */
export async function respond(entryId: string, texte: string): Promise<RespondOutcome> {
  const verdict = inspectContent(texte)
  if (verdict.decision === 'crise') return { decision: 'crise' }
  if (verdict.decision === 'bloque') return { decision: 'bloque' }

  const response = await call(`/cercle/entrees/${encodeURIComponent(entryId)}/reponses`, {
    method: 'POST',
    body: JSON.stringify({ texte }),
  })

  if (response.status === 401) return { decision: 'sans-compte' }
  if (response.status === 400 || response.status === 403 || response.status === 404) {
    return { decision: 'refus', message: await message(response, 'Envoi impossible.') }
  }
  if (response.status === 409) {
    return { decision: 'refus', message: await message(response, 'Envoi impossible.') }
  }
  if (!response.ok) throw new CircleError('Envoi impossible')

  const body: unknown = await response.json().catch(() => null)
  const decision = (body as { decision?: unknown } | null)?.decision
  if (decision === 'crise') return { decision: 'crise' }
  if (decision === 'bloque') return { decision: 'bloque' }
  if (decision === 'en_revue') return { decision: 'en_revue' }
  if (decision !== 'publiee') throw new CircleError('Reponse du serveur illisible')
  return { decision: 'publiee' }
}

export type ReportOutcome = 'enregistre' | 'deja' | 'sans-compte' | 'introuvable'

export async function report(
  cible: 'entree' | 'reponse',
  id: string,
  motif: ReportReason
): Promise<ReportOutcome> {
  const response = await call('/cercle/signalements', {
    method: 'POST',
    body: JSON.stringify({ cible, id, motif }),
  })
  if (response.status === 401) return 'sans-compte'
  if (response.status === 404) return 'introuvable'
  if (!response.ok) throw new CircleError('Signalement impossible')

  const body: unknown = await response.json().catch(() => null)
  // « deja » n'est pas un echec : la personne a bien signale, une seconde fois.
  return (body as { decision?: unknown } | null)?.decision === 'deja' ? 'deja' : 'enregistre'
}

export type SharedEntry = {
  readonly id: string
  readonly texte: string
  readonly tags: readonly string[]
  readonly partageeLe: string
  readonly reponses: readonly { readonly texte: string; readonly recueLe: string }[]
}

/** `null` sans session. */
export async function readMyShares(): Promise<SharedEntry[] | null> {
  const response = await call('/cercle/mes-entrees')
  if (response.status === 401) return null
  if (!response.ok) throw new CircleError('Lecture impossible')

  const body: unknown = await response.json().catch(() => null)
  const entrees = (body as { entrees?: unknown } | null)?.entrees
  if (!Array.isArray(entrees)) throw new CircleError('Reponse du serveur illisible')
  return entrees as SharedEntry[]
}

export type ResponseNews = {
  readonly nouvelles: number
  readonly derniere: string | null
}

/**
 * Combien de reponses sont arrivees depuis la derniere fois.
 *
 * Quelques octets, appeles a l'ouverture de l'accueil. Rapatrier `mes-entrees`
 * pour afficher un bandeau d'une ligne ferait passer tous ses textes sur des
 * donnees payees au volume.
 *
 * `null` sans session : l'accueil n'affiche alors rien du tout.
 */
export async function readResponseNews(depuis: string | null): Promise<ResponseNews | null> {
  const query = depuis === null ? '' : `?depuis=${encodeURIComponent(depuis)}`
  const response = await call(`/cercle/reponses${query}`)
  if (response.status === 401) return null
  if (!response.ok) throw new CircleError('Lecture impossible')

  const body: unknown = await response.json().catch(() => null)
  const nouvelles = (body as { nouvelles?: unknown } | null)?.nouvelles
  if (typeof nouvelles !== 'number') throw new CircleError('Reponse du serveur illisible')
  const derniere = (body as { derniere?: unknown }).derniere
  return { nouvelles, derniere: typeof derniere === 'string' ? derniere : null }
}
