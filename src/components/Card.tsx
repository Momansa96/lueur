import type { ReactNode } from 'react'
import { IconShield } from './icons'
import './Card.css'

type CardProps = {
  title?: string
  tone?: 'neutral' | 'warning' | 'crise'
  children: ReactNode
}

export function Card({ title, tone = 'neutral', children }: CardProps) {
  return (
    <section className={`card card--${tone}`}>
      {/* Le bouclier n'apparait que sur le garde-fou, et il ne remplace aucun mot :
          le texte de la carte dit deja tout, l'icone ne fait que le rendre
          reconnaissable d'un coup d'oeil au moment ou l'on ne lit plus tres bien. */}
      {tone === 'crise' && (
        <span className="card__chip">
          <IconShield size={18} />
        </span>
      )}
      {title !== undefined && <h2 className="card__title">{title}</h2>}
      {children}
    </section>
  )
}
