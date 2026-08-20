import './Pill.css'

/**
 * La pastille : une information courte, jamais une action.
 *
 * Elle porte un etat (« 1 partage restant aujourd'hui »), un theme d'entree, ou la
 * qualite de qui parle. Rien de cliquable ne prend cette forme - un element arrondi
 * et colore ressemble deja assez a un bouton pour qu'on evite l'ambiguite.
 *
 * Deux tons, et ils ne sont pas interchangeables (voir theme.css) : l'or pour ce
 * qui te concerne toi, la lavande pour ce qui vient des autres.
 */

type PillProps = {
  children: React.ReactNode
  tone?: 'glow' | 'calm'
}

export function Pill({ children, tone = 'calm' }: PillProps) {
  return <span className={`pill pill--${tone}`}>{children}</span>
}
