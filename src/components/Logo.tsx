/**
 * La marque : une lumiere, et un cercle autour d'elle.
 *
 * Le dessin dit les deux choses que le produit promet, et rien d'autre. Le point
 * central est la lueur - ce qui reste allume quand tout le reste s'eteint, et
 * l'image que le nom porte deja. Les trois arcs qui l'entourent sont le cercle :
 * des presences distinctes, separees par des vides, jamais un anneau ferme. On y
 * entre et on en sort, et personne n'y est enferme.
 *
 * Trois arcs et non un anneau plein : un cercle continu se lit comme une cible ou
 * un chargement. Trois presences se lisent comme des gens.
 *
 * Les deux couleurs ne sont pas decoratives : l'or est la lumiere, donc toi, donc
 * ce sur quoi on appuie ; la lavande est tout ce qui n'est pas toi. Le logo dit
 * ainsi la meme chose que le reste de l'interface, ce qui n'etait pas le cas quand
 * les arcs prenaient la couleur de l'action.
 *
 * Ce qui a ete ecarte, volontairement : un symbole vodun, un cauri, un motif
 * d'applique d'Abomey. Ce sont les images fortes du Benin, et c'est exactement
 * pourquoi elles ne conviennent pas ici - elles portent une appartenance
 * religieuse ou regionale que le produit n'a pas a attribuer a quelqu'un qui
 * l'ouvre un mauvais soir. Une lampe dans le noir, en revanche, ne demande
 * l'adhesion de personne.
 */

type LogoProps = {
  /** Cote en pixels. Le dessin reste lisible jusqu'a 16. */
  size?: number
  /** Vrai quand le logo est purement decoratif, accompagne d'un texte. */
  decorative?: boolean
}

/** Circonference du cercle des arcs, pour decouper trois presences egales. */
const RING_RADIUS = 8.6
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

/**
 * La longueur d'une presence, tiers de tour.
 *
 * Exportee parce que l'allumage (Splash) fait glisser les arcs d'exactement un
 * tiers de tour avant de les poser : la valeur doit venir d'ici, sinon le jour ou
 * le dessin change, l'animation atterrit a cote sans que rien ne le signale.
 */
export const RING_ARC = CIRCUMFERENCE / 3

export function Logo({ size = 28, decorative = true }: LogoProps) {
  return (
    <svg
      className="logo"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role={decorative ? 'presentation' : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : 'Lueur'}
    >
      <g
        stroke="var(--lueur-calm)"
        strokeWidth="2"
        strokeLinecap="round"
        // L'ouverture est en bas : c'est par la qu'on entre.
        transform="rotate(-118 12 12)"
      >
        <circle
          cx="12"
          cy="12"
          r={RING_RADIUS}
          strokeDasharray={`${RING_ARC * 0.62} ${RING_ARC * 0.38}`}
        />
      </g>
      <circle cx="12" cy="12" r="3.4" fill="var(--lueur-glow)" />
    </svg>
  )
}

/**
 * Le nom, dessine plutot qu'ecrit au hasard.
 *
 * Pas de police chargee depuis le reseau : elle se paierait en donnees mobiles a
 * chaque premiere ouverture, pour un mot de cinq lettres. La serif de titre est
 * celle que le systeme a deja (voir --lueur-font-display) : l'identite tient a la
 * forme des lettres, a l'espacement et au point, pas a une fonte achetee.
 */
export function Wordmark() {
  return (
    <span className="wordmark">
      <Logo size={26} />
      <span className="wordmark__name">Lueur</span>
    </span>
  )
}
