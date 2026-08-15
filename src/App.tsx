import { useCallback, useEffect, useState } from 'react'
import { Button } from './components/Button'
import { Card } from './components/Card'
import { useStorageAtRisk } from './hooks/useDisplayMode'
import { SCHEMA_VERSION } from './storage/migrations'
import { readPreference, writePreference } from './storage/preferences'
import { requestPersistentStorage, type PersistenceState } from './storage/persistence'
import './App.css'

const LAST_OPENED_KEY = 'last-opened'

/**
 * Ecran de verification du jalon 0.
 *
 * Il n'a pas vocation a survivre au jalon 1 : il existe pour prouver de bout en
 * bout ce que le jalon 0 promet - la base s'ouvre, la migration s'applique, une
 * valeur ecrite se relit apres redemarrage du telephone, et le mode d'affichage est
 * correctement detecte.
 */
export function App() {
  const storageAtRisk = useStorageAtRisk()
  const [persistence, setPersistence] = useState<PersistenceState | null>(null)
  const [lastOpened, setLastOpened] = useState<string | null | undefined>(undefined)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const [state, stored] = await Promise.all([
          requestPersistentStorage(),
          readPreference<string>(LAST_OPENED_KEY),
        ])
        if (cancelled) return
        setPersistence(state)
        setLastOpened(stored ?? null)
      } catch (cause) {
        if (cancelled) return
        // La base est la source de verite du produit : si elle ne s'ouvre pas, le
        // dire au lieu d'afficher un ecran vide qui laisserait croire a une base saine.
        setFailure(cause instanceof Error ? cause.message : String(cause))
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const recordVisit = useCallback(async () => {
    const stamp = new Date().toISOString()
    try {
      // L'etat n'est mis a jour qu'apres validation de la transaction : afficher la
      // valeur avant confirmation reviendrait a annoncer une ecriture qui n'a pas eu lieu.
      await writePreference(LAST_OPENED_KEY, stamp)
      setLastOpened(stamp)
      setFailure(null)
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : String(cause))
    }
  }, [])

  return (
    <main className="app">
      <h1>Lueur</h1>
      <p className="app__lead">
        Socle technique du jalon 0. Aucune fonctionnalité du produit n&apos;est encore implémentée.
      </p>

      {storageAtRisk && (
        <Card tone="warning" title="Cette application n'est pas installée">
          <p>
            Sur iPhone et iPad, le navigateur peut effacer les données enregistrées ici après sept
            jours sans ouverture. Pour les conserver, ajoute Lueur à ton écran d&apos;accueil :
            bouton Partager, puis « Sur l&apos;écran d&apos;accueil ».
          </p>
        </Card>
      )}

      <Card title="Stockage local">
        <dl className="app__facts">
          <dt>Version du schéma</dt>
          <dd>{SCHEMA_VERSION}</dd>

          <dt>Stockage persistant</dt>
          <dd>{persistence === null ? 'vérification…' : describePersistence(persistence)}</dd>

          <dt>Dernière visite enregistrée</dt>
          <dd>{describeLastOpened(lastOpened)}</dd>
        </dl>

        <Button onClick={() => void recordVisit()}>Enregistrer cette visite</Button>
        <p className="app__hint">
          Enregistre, ferme complètement l&apos;application, rouvre-la : la date doit être encore
          là.
        </p>
      </Card>

      {failure !== null && (
        <Card tone="warning" title="Le stockage local n'a pas répondu">
          <p className="app__failure">{failure}</p>
        </Card>
      )}
    </main>
  )
}

function describePersistence(state: PersistenceState): string {
  switch (state) {
    case 'granted':
      return 'accordé'
    case 'refused':
      return 'refusé par le navigateur'
    case 'unsupported':
      return 'non géré par ce navigateur'
  }
}

function describeLastOpened(value: string | null | undefined): string {
  if (value === undefined) return 'lecture…'
  if (value === null) return 'aucune'
  return new Date(value).toLocaleString('fr-FR')
}
