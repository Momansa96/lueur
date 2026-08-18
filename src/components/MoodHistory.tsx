import { MOOD_LABELS, type MoodCheckin, type MoodLevel } from '../storage/mood'
import { lastDays, type LocalDay } from '../utils/local-day'
import './MoodHistory.css'

type MoodHistoryProps = {
  checkins: MoodCheckin[]
  today: LocalDay
  windowSize: number
}

/**
 * Historique d'humeur en points bruts.
 *
 * Aucune ligne de tendance, aucune moyenne, aucun commentaire genere. Une courbe
 * *est* une interpretation : montrer une pente descendante a quelqu'un qui va mal
 * nourrit exactement la rumination que le journal guide cherche a eviter, et le fait
 * avec l'autorite d'un graphique. Les points, eux, disent seulement ce qui a ete
 * saisi.
 *
 * Les jours sans check-in restent visiblement vides. Ce n'est pas un trou a combler :
 * ne pas avoir ouvert l'application est une information neutre, et l'interpoler
 * inventerait une donnee.
 */
export function MoodHistory({ checkins, today, windowSize }: MoodHistoryProps) {
  const byDay = new Map(checkins.map((checkin) => [checkin.day, checkin]))
  const days = lastDays(today, windowSize)

  return (
    <ol className="mood-history" aria-label={`Historique sur ${windowSize} jours`}>
      {days.map((day) => {
        const checkin = byDay.get(day)
        return (
          <li key={day} className="mood-history__day">
            <span className="mood-history__track" aria-hidden="true">
              {checkin === undefined ? (
                <span className="mood-history__empty" />
              ) : (
                <span
                  className="mood-history__point"
                  style={{ bottom: `${levelToPercent(checkin.level)}%` }}
                />
              )}
            </span>
            <span className="mood-history__label">
              {checkin === undefined
                ? `${formatDay(day)} : pas de check-in`
                : `${formatDay(day)} : ${MOOD_LABELS[checkin.level]}`}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** Repartit les cinq niveaux entre 0 et 100 % de la hauteur de la colonne. */
function levelToPercent(level: MoodLevel): number {
  return ((level - 1) / 4) * 100
}

function formatDay(day: LocalDay): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}
