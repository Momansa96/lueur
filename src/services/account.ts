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

async function call(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${BASE}${path}`, {
    ...init,
    // Le jeton de session vit dans un cookie httpOnly : il part tout seul, mais
    // seulement si on le demande explicitement.
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', ...init?.headers },
  })
}

/**
 * Cree un compte et retourne le code de recuperation.
 *
 * Le code n'est rendu qu'ici, une seule fois, et n'est plus jamais relisible : il
 * n'est stocke qu'en hache cote serveur.
 */
export async function createAccount(): Promise<string> {
  const response = await call('/comptes', { method: 'POST' })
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

export async function deleteAccount(): Promise<void> {
  const response = await call('/comptes', { method: 'DELETE' })
  if (!response.ok) throw new AccountError('Suppression impossible')
}
