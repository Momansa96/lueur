/**
 * Les rares icones du produit, dessinees ici.
 *
 * Aucune bibliotheque : une dependance d'icones ajoutee pour trois dessins se paie
 * en octets sur la zone cible, ou la taille du paquet est une metrique produit.
 * Trois traces a la main coutent moins qu'un import.
 *
 * Elles sont toutes decoratives et portees par un texte qui dit la meme chose.
 * Une icone qui serait seule a porter un sens exclurait qui ne la reconnait pas -
 * et le cadenas, le telephone et le bouclier n'ont rien d'universel.
 */

type IconProps = {
  /** Cote en pixels. Les traces restent lisibles jusqu'a 14. */
  size?: number
}

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none' as const,
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
})

/** Ce qui reste ferme : l'anonymat, le journal prive. */
export function IconLock({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

/** Appeler quelqu'un. Le combine incline : un appel en cours, pas un annuaire. */
export function IconPhone({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M7.6 3.5 9.9 8l-2 1.9a13 13 0 0 0 6.2 6.2l1.9-2 4.5 2.3-.8 3.2a1.5 1.5 0 0 1-1.6 1.1A17.5 17.5 0 0 1 3.7 5.9a1.5 1.5 0 0 1 1.1-1.6Z" />
    </svg>
  )
}

/** Le garde-fou. Un abri, pas un avertissement. */
export function IconShield({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M12 2.8 4.8 5.6v6c0 4.4 2.9 8.3 7.2 9.6 4.3-1.3 7.2-5.2 7.2-9.6v-6Z" />
    </svg>
  )
}
