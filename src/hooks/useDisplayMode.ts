/**
 * Detection du mode d'affichage et de la plateforme.
 *
 * Sur iOS, l'ajout a l'ecran d'accueil n'est pas un confort : c'est ce qui empeche
 * WebKit d'effacer le journal apres sept jours sans ouverture (D-001). Ce hook est
 * donc la brique dont depend l'avertissement d'installation du jalon 1, et plus tard
 * la disponibilite du Web Push.
 */

import { useEffect, useState } from 'react'

export type DisplayMode = 'standalone' | 'browser'

const STANDALONE_QUERY = '(display-mode: standalone)'

/** Safari expose son propre drapeau, non standard, sur les web apps installees. */
type SafariNavigator = Navigator & { standalone?: boolean }

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const byMediaQuery = window.matchMedia?.(STANDALONE_QUERY).matches === true
  const bySafariFlag = (window.navigator as SafariNavigator).standalone === true
  return byMediaQuery || bySafariFlag
}

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false
  const agent = navigator.userAgent
  // L'iPad se declare comme un Mac depuis iPadOS 13 : le test tactile le rattrape.
  const isIpadOs = /Macintosh/.test(agent) && navigator.maxTouchPoints > 1
  return /iPad|iPhone|iPod/.test(agent) || isIpadOs
}

export function useDisplayMode(): DisplayMode {
  const [mode, setMode] = useState<DisplayMode>(() => (isStandalone() ? 'standalone' : 'browser'))

  useEffect(() => {
    const query = window.matchMedia?.(STANDALONE_QUERY)
    if (query === undefined) return

    const update = () => setMode(isStandalone() ? 'standalone' : 'browser')
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return mode
}

/**
 * Vrai quand le stockage local est expose a la suppression des sept jours de WebKit,
 * c'est-a-dire sur iOS tant que l'application n'a pas ete installee.
 */
export function useStorageAtRisk(): boolean {
  const mode = useDisplayMode()
  return isIos() && mode === 'browser'
}
