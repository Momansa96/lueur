import type { ButtonHTMLAttributes } from 'react'
import './Button.css'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'quiet'
}

export function Button({ variant = 'primary', ...props }: ButtonProps) {
  // Cible tactile d'au moins 44px imposee par la feuille de style : le public vise
  // utilise l'application de nuit, souvent d'une seule main.
  return <button {...props} className={`button button--${variant} ${props.className ?? ''}`} />
}
