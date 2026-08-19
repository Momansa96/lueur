import { MOOD_LABELS, MOOD_LEVELS, type MoodLevel } from '../storage/mood'
import './MoodPicker.css'

type MoodPickerProps = {
  value: MoodLevel | null
  onSelect: (level: MoodLevel) => void
  disabled?: boolean
}

/**
 * Echelle a cinq niveaux.
 *
 * Les niveaux sont nommes en toutes lettres et non representes par des visages ou
 * des couleurs allant du rouge au vert : une echelle coloree porte un jugement
 * implicite - le rouge est un probleme, le vert est la bonne reponse - alors qu'une
 * journee lourde est une information, pas une faute.
 */
export function MoodPicker({ value, onSelect, disabled = false }: MoodPickerProps) {
  return (
    <div className="mood-picker" role="radiogroup" aria-label="Comment était ta journée">
      {MOOD_LEVELS.map((level) => (
        <button
          key={level}
          type="button"
          role="radio"
          aria-checked={value === level}
          disabled={disabled}
          className={`mood-picker__option ${value === level ? 'mood-picker__option--selected' : ''}`}
          onClick={() => onSelect(level)}
        >
          {MOOD_LABELS[level]}
        </button>
      ))}
    </div>
  )
}
