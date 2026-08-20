import { useCallback, useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { deleteEntry, readEntries, type JournalEntry } from '../storage/journal'
import type { Route } from '../navigation/routes'

type JournalHistoryScreenProps = {
  navigate: (route: Route) => void
}

export function JournalHistoryScreen({ navigate }: JournalHistoryScreenProps) {
  const [entries, setEntries] = useState<JournalEntry[] | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  /** Incremente pour redemander une lecture apres une suppression. */
  const [reloads, setReloads] = useState(0)

  useEffect(() => {
    let cancelled = false

    readEntries()
      .then((result) => {
        if (cancelled) return
        setEntries(result)
        setFailure(null)
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setFailure(cause instanceof Error ? cause.message : String(cause))
      })

    return () => {
      cancelled = true
    }
  }, [reloads])

  const remove = useCallback(async (id: string) => {
    try {
      await deleteEntry(id)
      setConfirmingId(null)
      setReloads((count) => count + 1)
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : String(cause))
    }
  }, [])

  if (entries === null) {
    return (
      <section className="screen">
        <h1>Mes entrées</h1>
        <p>Lecture…</p>
      </section>
    )
  }

  return (
    <section className="screen">
      <h1>Mes entrées</h1>

      {/* Le partage part d'ici parce que c'est ici qu'on relit ce qu'on a ecrit.
          L'ecran de partage refait choisir l'entree et montre le texte exact avant
          l'envoi : un bouton par entree enverrait sans relecture. */}
      {entries.length > 0 && (
        <div className="screen__actions">
          <Button variant="quiet" onClick={() => navigate('partage')}>
            Partager une entrée dans le cercle
          </Button>
        </div>
      )}

      {entries.length === 0 ? (
        <Card>
          <p>Rien d&apos;écrit pour l&apos;instant.</p>
          <Button onClick={() => navigate('journal')}>Écrire une première entrée</Button>
        </Card>
      ) : (
        entries.map((entry) => (
          <Card key={entry.id}>
            <p className="screen__meta">{formatDateTime(entry.createdAt)}</p>
            <p className="screen__prompt">{entry.prompt}</p>
            <p className="screen__entry">{entry.text}</p>

            {confirmingId === entry.id ? (
              <div className="screen__actions">
                {/* La suppression est definitive : il n'existe aucune copie ailleurs. */}
                <Button onClick={() => void remove(entry.id)}>Supprimer définitivement</Button>
                <Button variant="quiet" onClick={() => setConfirmingId(null)}>
                  Annuler
                </Button>
              </div>
            ) : (
              <Button variant="quiet" onClick={() => setConfirmingId(entry.id)}>
                Supprimer
              </Button>
            )}
          </Card>
        ))
      )}

      {failure !== null && (
        <Card tone="warning" title="Le journal n'a pas répondu">
          <p className="screen__failure">{failure}</p>
        </Card>
      )}
    </section>
  )
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })
}
