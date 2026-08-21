import { useEffect, useState, type CSSProperties } from 'react'
import { Logo, RING_ARC } from './Logo'
import './Splash.css'

/**
 * L'allumage : la lumiere vient, le cercle se pose autour, le nom arrive.
 *
 * L'ordre n'est pas decoratif, c'est la phrase du produit dans l'ordre ou elle se
 * dit. Le point d'or d'abord - la lueur existe avant qu'on l'entoure ; les trois
 * presences ensuite, qui glissent d'un tiers de tour et s'arretent. Elles glissent
 * plutot qu'elles ne tournent : un anneau qui tourne est un indicateur de
 * chargement, exactement ce que le dessin de la marque s'interdit.
 *
 * Ce que le voile cache, accessoirement : l'instant ou l'application lit ses
 * reglages en IndexedDB et n'a encore rien a montrer. C'etait un ecran vide.
 *
 * Il ne s'agit pas de faire patienter. La sequence dure moins d'une seconde et
 * demie, elle n'attend rien et ne retarde rien : l'application est prete derriere
 * elle. Elle n'apparait qu'a l'ouverture de la page, jamais entre deux ecrans.
 */

/** Duree de la sequence avant l'effacement. Voir les keyframes de Splash.css. */
const HOLD_MS = 1050

/**
 * Duree d'attente quand le mouvement est refuse.
 *
 * La sequence n'a alors plus lieu - la regle globale de theme.css annule les
 * animations - et la marque apparait deja posee. La laisser aussi longtemps a
 * l'ecran ne serait plus un allumage mais un blocage : une image fixe qui ne
 * bouge pas se lit comme une application qui ne demarre pas.
 */
const STILL_HOLD_MS = 450

/** Duree de l'effacement, alignee sur la transition de `.splash`. */
const FADE_MS = 400

type Phase = 'visible' | 'leaving' | 'done'

function prefersReducedMotion(): boolean {
  // jsdom n'implemente pas matchMedia, et le composant doit rester rendable en
  // test : une garde plutot qu'un appel qui jetterait.
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function Splash() {
  const [phase, setPhase] = useState<Phase>('visible')

  useEffect(() => {
    const hold = prefersReducedMotion() ? STILL_HOLD_MS : HOLD_MS
    // Deux minuteries plutot que l'evenement de fin d'animation : sous
    // prefers-reduced-motion, aucune animation ne se termine puisqu'il n'y en a
    // plus, et le voile resterait a l'ecran pour toujours.
    const leaving = window.setTimeout(() => setPhase('leaving'), hold)
    const done = window.setTimeout(() => setPhase('done'), hold + FADE_MS)
    return () => {
      window.clearTimeout(leaving)
      window.clearTimeout(done)
    }
  }, [])

  if (phase === 'done') {
    return null
  }

  return (
    <div
      className={`splash ${phase === 'leaving' ? 'splash--leaving' : ''}`}
      // Le voile n'est pas une etape : rien a lire, rien a faire. Une personne qui
      // ecoute l'application est deja dans l'accueil, qui est rendu derriere.
      aria-hidden="true"
      // Le tiers de tour vient du dessin lui-meme (Logo), pas d'un nombre recopie.
      style={{ '--splash-arc': `${RING_ARC}px` } as CSSProperties}
    >
      <span className="splash__mark">
        <Logo size={78} />
      </span>
      <span className="splash__name">Lueur</span>
    </div>
  )
}
