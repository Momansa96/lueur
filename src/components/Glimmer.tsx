import './Glimmer.css'

/**
 * La signature du produit : une lumiere qui respire.
 *
 * C'est la seule animation de l'application une fois ouverte - l'allumage (Splash)
 * est l'autre, et il ne joue qu'au lancement. Elle ne signale rien. Elle est la
 * pour qu'un ecran ouvert un mauvais soir ne soit pas immobile - une page qui ne
 * bouge pas du tout se lit comme une page qui ne repond plus. Le rythme est lent
 * (3,2 s), plus lent qu'une respiration au repos : c'est ce qui la rend calmante
 * plutot qu'attentionnelle. Une pulsation rapide serait une alerte.
 *
 * Radial et non lineaire : la charte exclut le degrade lineaire, pas une source de
 * lumiere ponctuelle - qui est precisement le sujet du nom.
 */

type GlimmerProps = {
  /** Cote en pixels. */
  size?: number
}

export function Glimmer({ size = 64 }: GlimmerProps) {
  return <div className="glimmer" style={{ width: size, height: size }} aria-hidden="true" />
}
