/**
 * Appels au serveur pour le compte anonyme.
 *
 * C'est le seul endroit de l'application qui parle au reseau. Le journal et
 * l'humeur n'y passent jamais (D-001) : un compte ne sert qu'a porter l'historique
 * du cercle, et le code de recuperation ne rend pas le journal.
 *
 * Aucune de ces fonctions ne confirme quoi que ce soit sur la foi d'une requete
 * partie. Une reponse au corps vide ou mal formee est traitee comme un echec :
 * afficher « compte cree » sans code recu serait un mensonge que l'ecran
 * persisterait ensuite.
 */

const BASE = '/api'

export class AccountError extends Error {}

/**
 * Types de profil, recopies du backend.
 *
 * La duplication est assumee : `shared/` n'arrive qu'au jalon 3 avec le filtrage
 * de contenu, et poser une cible TypeScript pour deux chaines couterait plus que
 * la copie. Ce n'est pas une liste blanche a tenir a jour - le serveur reste
 * l'autorite, il refuse toute valeur qu'il ne connait pas et rend ce qu'il a
 * ecrit.
 */
export const PROFILE_TYPES = ['partage', 'oreille'] as const

export type ProfileType = (typeof PROFILE_TYPES)[number]

async function call(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${BASE}${path}`, {
    ...init,
    // Le jeton de session vit dans un cookie httpOnly : il part tout seul, mais
    // seulement si on le demande explicitement.
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', ...init?.headers },
  })
}

export type Consent = { readonly document: string; readonly version: string }

export type ConsentRecord = Consent & {
  readonly acceptedAt: string
  readonly origin: string
}

/**
 * Cree un compte et retourne le code de recuperation.
 *
 * Le code n'est rendu qu'ici, une seule fois, et n'est plus jamais relisible : il
 * n'est stocke qu'en hache cote serveur.
 *
 * Les consentements partent **dans la meme requete** que la creation. Un appel
 * separe laisserait une fenetre, si courte soit-elle, ou un compte existe sans
 * preuve de l'accord qui l'a autorise - et c'est precisement ce que l'article 7.1
 * demande de ne pas avoir.
 */
export async function createAccount(consentements: readonly Consent[]): Promise<string> {
  const response = await call('/comptes', {
    method: 'POST',
    body: JSON.stringify({ consentements }),
  })
  if (!response.ok) throw new AccountError('Creation impossible')

  const body: unknown = await response.json().catch(() => null)
  const code = (body as { code?: unknown } | null)?.code
  if (typeof code !== 'string' || code === '') {
    // Le serveur a repondu 201 sans code exploitable. Le compte existe peut-etre,
    // mais on ne peut pas le dire a la personne : sans code, il est deja perdu.
    throw new AccountError('Creation impossible')
  }
  return code
}

/**
 * Tente une recuperation.
 *
 * Retourne un booleen et rien d'autre : le serveur ne distingue pas les causes
 * d'echec, l'appelant ne doit donc pas pouvoir en inventer.
 */
export async function recoverAccount(code: string): Promise<boolean> {
  const response = await call('/comptes/recuperation', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
  return response.ok
}

export async function hasServerSession(): Promise<boolean> {
  const response = await call('/session')
  if (!response.ok) return false
  const body: unknown = await response.json().catch(() => null)
  return (body as { connecte?: unknown } | null)?.connecte === true
}

function readProfileBody(body: unknown): ProfileType {
  const profil = (body as { profil?: unknown } | null)?.profil
  const known = PROFILE_TYPES.find((candidate) => candidate === profil)
  // Une reponse dont on ne comprend pas le profil est un echec, pas un repli sur
  // « partage » : afficher un profil que la personne n'a pas choisi est un
  // mensonge, et elle le corrigerait sans savoir qu'elle ne corrige rien.
  if (known === undefined) throw new AccountError('Profil illisible')
  return known
}

export async function readProfile(): Promise<ProfileType> {
  const response = await call('/comptes/profil')
  if (!response.ok) throw new AccountError('Lecture impossible')
  return readProfileBody(await response.json().catch(() => null))
}

/** Rend le profil **confirme par le serveur**, jamais celui qu'on a demande. */
export async function updateProfile(profil: ProfileType): Promise<ProfileType> {
  const response = await call('/comptes/profil', {
    method: 'PUT',
    body: JSON.stringify({ profil }),
  })
  if (!response.ok) throw new AccountError('Enregistrement impossible')
  return readProfileBody(await response.json().catch(() => null))
}

export async function deleteAccount(): Promise<void> {
  const response = await call('/comptes', { method: 'DELETE' })
  if (!response.ok) throw new AccountError('Suppression impossible')
}

/** Ce que le serveur a enregistre comme preuve, rendu a la personne concernee. */
export async function readConsents(): Promise<ConsentRecord[]> {
  const response = await call('/comptes/consentements')
  if (!response.ok) throw new AccountError('Lecture impossible')
  const body: unknown = await response.json().catch(() => null)
  const consentements = (body as { consentements?: unknown } | null)?.consentements
  if (!Array.isArray(consentements)) throw new AccountError('Reponse du serveur illisible')
  return consentements as ConsentRecord[]
}

/**
 * Enregistre un accord sur un compte deja cree.
 *
 * Sert la reprise : le jour ou une version change, on redemande l'accord sans
 * recreer de compte.
 */
export async function recordConsents(consentements: readonly Consent[]): Promise<void> {
  const response = await call('/comptes/consentements', {
    method: 'POST',
    body: JSON.stringify({ consentements }),
  })
  if (!response.ok) throw new AccountError('Enregistrement impossible')
}
