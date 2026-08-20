import { useCallback, useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import type { Route } from '../navigation/routes'
import { buildExport, exportFileName, serializeExport } from '../storage/export'
import { deleteAllLocalData } from '../storage/reset'
import {
  DEFAULT_SETTINGS,
  WEEKDAY_LABELS,
  readSettings,
  writeSettings,
  type Settings,
  type Weekday,
} from '../storage/settings'

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 0]

type SettingsScreenProps = {
  navigate: (route: Route) => void
}

export function SettingsScreen({ navigate }: SettingsScreenProps) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [exporting, setExporting] = useState(false)
  const [exported, setExported] = useState<string | null>(null)
  const [confirmingReset, setConfirmingReset] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    readSettings()
      .then(setSettings)
      .catch((cause: unknown) => setFailure(describe(cause)))
  }, [])

  const persist = useCallback(async (next: Settings) => {
    // L'affichage suit l'ecriture confirmee. Un interrupteur qui bascule a l'ecran
    // sans que le reglage soit ecrit est precisement le defaut que le projet
    // s'interdit : l'interface affirmerait un etat que rien ne soutient.
    try {
      await writeSettings(next)
      setSettings(next)
      setFailure(null)
    } catch (cause) {
      setFailure(describe(cause))
    }
  }, [])

  const exportData = useCallback(async () => {
    setExporting(true)
    try {
      const payload = await buildExport()
      const blob = new Blob([serializeExport(payload)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = exportFileName(payload)
      link.click()
      URL.revokeObjectURL(url)
      setExported(
        `${payload.journalEntries.length} entrées et ${payload.moodCheckins.length} check-ins`
      )
      setFailure(null)
    } catch (cause) {
      setFailure(describe(cause))
    } finally {
      setExporting(false)
    }
  }, [])

  const reset = useCallback(async () => {
    try {
      await deleteAllLocalData()
      // Rechargement complet : les ecrans montes tiennent des donnees qui n'existent
      // plus, et les laisser a l'ecran donnerait a croire que rien n'a ete supprime.
      window.location.href = '/'
    } catch (cause) {
      setFailure(describe(cause))
    }
  }, [])

  return (
    <section className="screen">
      <h1>Réglages</h1>

      <Card title="Rappel">
        <p className="screen__hint">
          Le rappel apparaît sur l&apos;accueil, à l&apos;ouverture de Lueur. Aucune notification ne
          sortira de l&apos;application, et rien ne s&apos;affiche si tu es déjà passé
          aujourd&apos;hui.
        </p>

        <label className="screen__switch">
          <input
            type="checkbox"
            checked={settings.reminder.enabled}
            onChange={(event) =>
              void persist({
                ...settings,
                reminder: { ...settings.reminder, enabled: event.target.checked },
              })
            }
          />
          Me proposer de passer
        </label>

        {settings.reminder.enabled && (
          <>
            <label className="screen__label" htmlFor="reminder-hour">
              Vers quelle heure
            </label>
            <select
              id="reminder-hour"
              className="screen__select"
              value={settings.reminder.hour}
              onChange={(event) =>
                void persist({
                  ...settings,
                  reminder: { ...settings.reminder, hour: Number(event.target.value) },
                })
              }
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, '0')} h
                </option>
              ))}
            </select>

            <fieldset className="screen__fieldset">
              <legend className="screen__label">Quels jours</legend>
              {WEEKDAYS.map((day) => (
                <label key={day} className="screen__switch">
                  <input
                    type="checkbox"
                    checked={settings.reminder.days.includes(day)}
                    onChange={(event) => {
                      const days = event.target.checked
                        ? [...settings.reminder.days, day]
                        : settings.reminder.days.filter((candidate) => candidate !== day)
                      void persist({ ...settings, reminder: { ...settings.reminder, days } })
                    }}
                  />
                  {WEEKDAY_LABELS[day]}
                </label>
              ))}
            </fieldset>
          </>
        )}
      </Card>

      {/* L'acces a l'aide est permanent et ne depend de rien : ni compte, ni
          reseau au moment ou on en a besoin, ni passage par le cercle. Il est
          place avant le reste parce que c'est ce qu'on cherche quand on cherche
          vite. */}
      <Card title="Parler à quelqu’un">
        <p>
          Des numéros de structures au Bénin, avec les heures où l’on décroche. Rien de ce que tu
          écris ne leur est transmis.
        </p>
        <div className="screen__actions">
          <Button variant="quiet" onClick={() => navigate('aide')}>
            Voir les numéros
          </Button>
        </div>
      </Card>

      {/* Le compte ne sert qu'au cercle : il vit dans les reglages, pas dans la
          barre de navigation, ou il suggererait une inscription obligatoire. */}
      <Card title="Mon compte">
        <p>
          Un compte anonyme te permet de partager une entrée dans le cercle. Il ne demande ni nom,
          ni adresse. Ton journal reste sur ce téléphone dans tous les cas.
        </p>
        <div className="screen__actions">
          <Button variant="quiet" onClick={() => navigate('compte')}>
            Gérer mon compte
          </Button>
        </div>
      </Card>

      <Card title="Exporter mes données">
        <p>
          Tes données ne sont que sur ce téléphone. Si tu le perds ou si tu en changes, elles ne se
          retrouvent pas.
        </p>
        <p>
          Le fichier exporté, lui, n&apos;est plus protégé par Lueur : il contient ton journal en
          clair. Garde-le dans un endroit que toi seul ouvres.
        </p>
        <Button onClick={() => void exportData()} disabled={exporting}>
          Exporter dans un fichier
        </Button>
        {exported !== null && <p className="screen__hint">Fichier créé : {exported}.</p>}
      </Card>

      <Card title="Lueur et l'accompagnement professionnel">
        <p>
          Lueur ne remplace pas un accompagnement professionnel. Si tu traverses une période
          difficile, en parler à un médecin ou à un proche reste ce qui aide le plus.
        </p>
      </Card>

      {/* Acces permanent, et pas seulement au moment de s'inscrire : quelqu'un qui
          veut relire ce qu'il a accepte ne doit pas avoir a supprimer son compte
          pour le retrouver. */}
      <Card title="Conditions et confidentialité">
        <p>
          Ce que Lueur fait de ce que tu partages, ce qu&apos;elle ne fait pas, et ce que tu peux
          perdre si tu changes de téléphone.
        </p>
        <div className="screen__actions">
          <Button variant="quiet" onClick={() => navigate('legal')}>
            Lire les textes
          </Button>
        </div>
      </Card>

      <Card tone="warning" title="Tout supprimer">
        <p>
          Supprime les check-ins, le journal et les réglages de ce téléphone. Il n&apos;existe
          aucune copie ailleurs : cette action est définitive.
        </p>
        {confirmingReset ? (
          <div className="screen__actions">
            <Button onClick={() => void reset()}>Oui, tout supprimer</Button>
            <Button variant="quiet" onClick={() => setConfirmingReset(false)}>
              Annuler
            </Button>
          </div>
        ) : (
          <Button variant="quiet" onClick={() => setConfirmingReset(true)}>
            Supprimer mes données
          </Button>
        )}
      </Card>

      {failure !== null && (
        <Card tone="warning" title="L'action n'a pas abouti">
          <p className="screen__failure">{failure}</p>
        </Card>
      )}
    </section>
  )
}

function describe(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}
