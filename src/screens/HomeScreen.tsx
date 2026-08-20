import { useCallback, useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Pill } from '../components/Pill'
import { MoodPicker } from '../components/MoodPicker'
import { ReminderNotice } from '../components/ReminderNotice'
import { ResponseNotice } from '../components/ResponseNotice'
import { useStorageAtRisk } from '../hooks/useDisplayMode'
import { readCheckin, readAllCheckins, saveCheckin, type MoodLevel } from '../storage/mood'
import { readSettings } from '../storage/settings'
import { readReminderDismissal, writeReminderDismissal } from '../storage/reminder'
import { readCircleNotice } from '../storage/circle-notice'
import { readResponseNews } from '../services/circle'
import { localDay } from '../utils/local-day'
import { shouldRemind } from '../utils/reminder'
import { currentStreak, describeStreak } from '../utils/streak'
import type { Route } from '../navigation/routes'

type HomeScreenProps = {
  navigate: (route: Route) => void
}

export function HomeScreen({ navigate }: HomeScreenProps) {
  const storageAtRisk = useStorageAtRisk()
  const today = localDay(new Date())

  const [level, setLevel] = useState<MoodLevel | null>(null)
  const [streak, setStreak] = useState(0)
  const [saving, setSaving] = useState(false)
  const [reminderHour, setReminderHour] = useState<number | null>(null)
  const [newResponses, setNewResponses] = useState(0)
  const [failure, setFailure] = useState<string | null>(null)
  /** Incremente pour redemander une lecture apres une ecriture. */
  const [reloads, setReloads] = useState(0)

  const refresh = useCallback(() => setReloads((count) => count + 1), [])

  useEffect(() => {
    let cancelled = false

    Promise.all([readCheckin(today), readAllCheckins()])
      .then(([todayCheckin, all]) => {
        if (cancelled) return
        setLevel(todayCheckin?.level ?? null)
        setStreak(
          currentStreak(
            all.map((checkin) => checkin.day),
            today
          )
        )
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setFailure(cause instanceof Error ? cause.message : String(cause))
      })

    return () => {
      cancelled = true
    }
  }, [today, reloads])

  useEffect(() => {
    let cancelled = false

    // Le rappel se decide a chaque affichage de l'accueil, jamais une fois pour
    // toutes : une application laissee ouverte passe l'heure choisie sans etre
    // rechargee, et un calcul fait au demarrage l'aurait rate.
    Promise.all([readSettings(), readReminderDismissal()])
      .then(([settings, dismissedDay]) => {
        if (cancelled) return
        const due = shouldRemind({
          enabled: settings.reminder.enabled,
          hour: settings.reminder.hour,
          days: settings.reminder.days,
          now: new Date(),
          today,
          dismissedDay,
          checkedInToday: level !== null,
        })
        setReminderHour(due ? settings.reminder.hour : null)
      })
      .catch(() => {
        // Un rappel qu'on ne peut pas calculer ne s'affiche pas, et n'empeche rien
        // d'autre : c'est un confort, pas un chemin critique.
        if (!cancelled) setReminderHour(null)
      })

    return () => {
      cancelled = true
    }
  }, [today, level])

  useEffect(() => {
    let cancelled = false

    // Le seul appel reseau de l'accueil, et il n'a lieu que pour quelqu'un qui a
    // deja partage quelque chose. Le chemin quotidien - check-in, journal, humeur -
    // reste entierement local (D-001), et le reste de l'ecran ne depend pas de
    // cette lecture.
    readCircleNotice()
      .then(async (notice) => {
        if (cancelled || !notice.shared) return
        const news = await readResponseNews(notice.lastSeen)
        if (!cancelled && news !== null) setNewResponses(news.nouvelles)
      })
      .catch(() => {
        // Hors ligne, ou session expiree : l'accueil n'affiche simplement rien.
        // Un bandeau d'erreur pour une nouvelle qu'on n'a pas pu aller chercher
        // inquieterait sans rien apporter, et le cercle reste accessible par
        // l'onglet.
        if (!cancelled) setNewResponses(0)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const dismissReminder = useCallback(() => {
    setReminderHour(null)
    // L'ecran se ferme sans attendre l'ecriture : au pire le rappel revient a la
    // prochaine ouverture, ce qui est moins grave qu'un bouton qui ne repond pas.
    void writeReminderDismissal(today).catch(() => undefined)
  }, [today])

  const record = useCallback(
    async (chosen: MoodLevel) => {
      setSaving(true)
      try {
        await saveCheckin(chosen)
        // L'etat n'avance qu'apres l'ecriture confirmee : afficher le check-in comme
        // enregistre avant validation de la transaction serait un mensonge que
        // l'interface entretiendrait ensuite jusqu'au prochain chargement.
        refresh()
        setFailure(null)
      } catch (cause) {
        setFailure(cause instanceof Error ? cause.message : String(cause))
      } finally {
        setSaving(false)
      }
    },
    [refresh]
  )

  const streakLabel = describeStreak(streak)

  return (
    <section className="screen">
      <h1>Aujourd&apos;hui</h1>

      {storageAtRisk && (
        <Card tone="warning" title="Ajoute Lueur à ton écran d'accueil">
          <p>
            Sans cela, ton téléphone peut effacer ce que tu écris après sept jours sans ouverture.
            Bouton Partager, puis « Sur l&apos;écran d&apos;accueil ».
          </p>
        </Card>
      )}

      {/* Avant le rappel : une reponse recue est une nouvelle, le rappel n'est
          qu'une proposition. */}
      {newResponses > 0 && (
        <ResponseNotice count={newResponses} onRead={() => navigate('partages')} />
      )}

      {reminderHour !== null && (
        <ReminderNotice
          hour={reminderHour}
          onWrite={() => navigate('journal')}
          onDismiss={dismissReminder}
        />
      )}

      <Card title={level === null ? 'Comment était ta journée ?' : 'Ta journée'}>
        <MoodPicker value={level} onSelect={(chosen) => void record(chosen)} disabled={saving} />
        {level !== null && (
          <p className="screen__hint">
            C&apos;est noté. Tu peux changer ta réponse jusqu&apos;à la fin de la journée.
          </p>
        )}
        {/* Aucune mention de serie rompue : voir src/utils/streak.ts. La pastille
            n'apparait qu'a partir de deux jours et disparait sans bruit, ce qui est
            exactement l'inverse d'un compteur qui retombe a zero sous les yeux. */}
        {streakLabel !== null && (
          <p className="screen__hint">
            <Pill tone="glow">{streakLabel}</Pill>
          </p>
        )}
      </Card>

      <Card title="Écrire">
        <p>Une question pour commencer, si tu veux poser quelque chose.</p>
        <Button onClick={() => navigate('journal')}>Ouvrir le journal</Button>
      </Card>

      {failure !== null && (
        <Card tone="warning" title="Ça n'a pas été enregistré">
          <p>Réessaie dans un moment. Rien n&apos;a été perdu de ce qui était déjà là.</p>
          <p className="screen__failure">{failure}</p>
        </Card>
      )}
    </section>
  )
}
