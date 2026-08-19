import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_ROUTE, pathFromRoute, routeFromPath, type Route } from './routes'

export type Navigation = {
  route: Route
  navigate: (route: Route) => void
  /** Retour explicite, cable sur l'historique du navigateur. */
  back: () => void
}

export function useRoute(): Navigation {
  const [route, setRoute] = useState<Route>(() =>
    typeof window === 'undefined' ? DEFAULT_ROUTE : routeFromPath(window.location.pathname)
  )

  useEffect(() => {
    // Sans cet ecouteur, le bouton retour materiel d'Android ferme l'application
    // installee au lieu de revenir a l'ecran precedent.
    const onPopState = () => setRoute(routeFromPath(window.location.pathname))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = useCallback((next: Route) => {
    window.history.pushState(null, '', pathFromRoute(next))
    setRoute(next)
    // Chaque ecran est une page pour la personne qui l'utilise : la position de
    // defilement de l'ecran precedent n'a aucune raison d'etre conservee.
    window.scrollTo(0, 0)
  }, [])

  const back = useCallback(() => {
    window.history.back()
  }, [])

  return { route, navigate, back }
}
