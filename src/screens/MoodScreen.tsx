import { useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { MoodHistory } from '../components/MoodHistory'
import { readCheckinsBetween, type MoodCheckin } from '../storage/mood'
import { lastDays, localDay } from '../utils/local-day'
import { countCheckedDays } from '../utils/streak'

/**
 * Tableau de bord d'humeur.
 *
 * La fenetre de 7 jours est celle par defaut, volontairement. Une vue de 30 jours
 * ouverte d'emblee donne a lire une forme d'ensemble - une pente, une couleur
 * generale - que personne n'a demandee et qui pese lourd un jour ou l'on va mal.
 * Elle reste accessible, sur un geste explicite.
 */
const WINDOWS = [7, 30] as const

export function MoodScreen() {
  const today = localDay(new Date())
  const [windowSize, setWindowSize] = useState<(typeof WINDOWS)[number]>(7)
  const [checkins, setCheckins] = useState<MoodCheckin[]>([])
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    const days = lastDays(today, windowSize)
    const from = days[0] as string
    readCheckinsBetween(from, today)
      .then(setCheckins)
      .catch((cause: unknown) => {
        setFailure(cause instanceof Error ? cause.message : String(cause))
      })
  }, [today, windowSize])

  const filled = countCheckedDays(
    checkins.map((checkin) => checkin.day),
    lastDays(today, windowSize)[0] as string,
    today
  )

  return (
    <section className="screen">
      <h1>Mon humeur</h1>

      <Card>
        <div className="screen__actions">
          {WINDOWS.map((size) => (
            <Button
              key={size}
              variant={size === windowSize ? 'primary' : 'quiet'}
              onClick={() => setWindowSize(size)}
            >
              {size} jours
            </Button>
          ))}
        </div>

        <MoodHistory checkins={checkins} today={today} windowSize={windowSize} />

        {/* Un decompte factuel, sans objectif ni pourcentage de reussite : la
            regularite n'est pas une performance a atteindre. */}
        <p className="screen__hint">
          {filled === 0
            ? 'Aucun check-in sur cette période.'
            : `${filled} ${filled === 1 ? 'journée notée' : 'journées notées'} sur cette période.`}
        </p>
      </Card>

      {failure !== null && (
        <Card tone="warning" title="L'historique n'a pas pu être lu">
          <p className="screen__failure">{failure}</p>
        </Card>
      )}
    </section>
  )
}
