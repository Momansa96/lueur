/**
 * Navigation.
 *
 * Ecrite a la main plutot qu'avec une bibliotheque de routage : l'application a douze
 * ecrans, sans route imbriquee, sans parametre d'URL et sans chargement de donnees
 * par route. La taille du bundle est une metrique produit sur la zone cible
 * (connectivite intermittente, donnees mobiles payees au volume), et un routeur
 * complet ferait ici plus de poids que de service.
 *
 * Ce qui n'est pas negociable en revanche, et que ce module traite : le bouton
 * retour materiel d'Android. Une application installee en mode standalone qui ignore
 * `popstate` ferme la fenetre au premier appui, au milieu d'une saisie de journal.
 */

export const ROUTES = [
  'accueil',
  'journal',
  'historique',
  'humeur',
  'reglages',
  'compte',
  'recuperation',
  'aide',
  'cercle',
  'partages',
  'partage',
  'legal',
] as const

export type Route = (typeof ROUTES)[number]

export const DEFAULT_ROUTE: Route = 'accueil'

export const ROUTE_TITLES: Record<Route, string> = {
  accueil: 'Accueil',
  journal: 'Écrire',
  historique: 'Mes entrées',
  humeur: 'Mon humeur',
  reglages: 'Réglages',
  compte: 'Mon compte',
  recuperation: 'Retrouver mon compte',
  aide: 'Parler à quelqu’un',
  cercle: 'Cercle',
  partages: 'Mes partages',
  partage: 'Partager',
  legal: 'Conditions et confidentialité',
}

export function isRoute(value: string): value is Route {
  return (ROUTES as readonly string[]).includes(value)
}

/** Route portee par une URL. Toute URL inconnue retombe sur l'accueil. */
export function routeFromPath(pathname: string): Route {
  const candidate = pathname.replace(/^\/+|\/+$/g, '')
  return isRoute(candidate) ? candidate : DEFAULT_ROUTE
}

export function pathFromRoute(route: Route): string {
  return route === DEFAULT_ROUTE ? '/' : `/${route}`
}
