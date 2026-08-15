import type { ReactNode } from 'react'
import './Card.css'

type CardProps = {
  title?: string
  tone?: 'neutral' | 'warning'
  children: ReactNode
}

export function Card({ title, tone = 'neutral', children }: CardProps) {
  return (
    <section className={`card card--${tone}`}>
      {title !== undefined && <h2 className="card__title">{title}</h2>}
      {children}
    </section>
  )
}
