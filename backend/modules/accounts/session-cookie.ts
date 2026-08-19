/**
 * Le cookie de session, partage entre les modules qui l'exigent.
 *
 * Extrait des routes de compte le jour ou la moderation en a eu besoin : deux
 * lectures de cookie ecrites separement finissent par diverger sur un detail -
 * l'encodage, un espace - et la divergence ne se voit que sur le navigateur qui
 * echoue.
 */

import type { Request, Response } from 'express'

export const SESSION_COOKIE = 'lueur_session'

export function readCookie(request: Request, name: string): string | null {
  // Un analyseur de cookies complet serait une dependance pour une ligne.
  const header = request.headers.cookie
  if (header === undefined) return null
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return null
}

export function setSessionCookie(response: Response, token: string, secure: boolean): void {
  // httpOnly : IndexedDB est lisible par tout script de la page, un jeton qui y
  // dormirait serait expose a la moindre faille XSS sans etre revocable (§2.4 de
  // la revue). SameSite=Strict : rien de ce produit ne se declenche depuis un
  // autre site, et c'est aussi ce qui protege les formulaires de moderation d'une
  // soumission venue d'ailleurs.
  response.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure,
    path: '/',
    maxAge: 400 * 24 * 60 * 60 * 1000,
  })
}
