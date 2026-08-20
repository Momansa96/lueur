import { useCallback, useEffect, useState } from 'react'
import { useRoute } from './navigation/useRoute'
import { ROUTE_TITLES, type Route } from './navigation/routes'
import { HomeScreen } from './screens/HomeScreen'
import { JournalScreen } from './screens/JournalScreen'
import { JournalHistoryScreen } from './screens/JournalHistoryScreen'
import { MoodScreen } from './screens/MoodScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { AccountScreen } from './screens/AccountScreen'
import { RecoveryScreen } from './screens/RecoveryScreen'
import { HelpScreen } from './screens/HelpScreen'
import { CircleScreen } from './screens/CircleScreen'
import { LegalScreen } from './screens/LegalScreen'
import { ShareScreen } from './screens/ShareScreen'
import { OnboardingScreen } from './screens/OnboardingScreen'
import { Wordmark } from './components/Logo'
import { readSettings, writeSettings } from './storage/settings'
import { requestPersistentStorage } from './storage/persistence'
import './App.css'

/** Les reglages sont a un clic depuis n'importe quel ecran, via cette barre. */
const NAV_ROUTES: Route[] = ['accueil', 'journal', 'humeur', 'cercle', 'reglages']

export function App() {
  const { route, navigate } = useRoute()
  const [onboarded, setOnboarded] = useState<boolean | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    const start = async () => {
      // Demande de stockage persistant au premier lancement. Elle echoue sans
      // consequence la ou elle n'est pas honoree : ce n'est pas un prerequis.
      void requestPersistentStorage()
      const settings = await readSettings()
      setOnboarded(settings.onboarded)
    }

    void start().catch((cause: unknown) => {
      setFailure(cause instanceof Error ? cause.message : String(cause))
      // Sans reglages lisibles, on montre l'accueil plutot qu'un ecran vide : la
      // personne doit pouvoir utiliser l'application meme si cette lecture echoue.
      setOnboarded(true)
    })
  }, [])

  const finishOnboarding = useCallback(async () => {
    try {
      const settings = await readSettings()
      await writeSettings({ ...settings, onboarded: true })
    } catch {
      // L'ecran d'accueil se reaffichera au prochain lancement, ce qui est sans
      // gravite. Bloquer l'entree dans l'application le serait davantage.
    }
    setOnboarded(true)
  }, [])

  if (onboarded === null) {
    return <main className="app" />
  }

  if (!onboarded) {
    return (
      <main className="app">
        <OnboardingScreen onDone={() => void finishOnboarding()} />
      </main>
    )
  }

  return (
    <>
      <main className="app">
        {/* L'en-tete ne porte aucune action : il dit seulement ou l'on est. */}
        <header className="brand">
          <Wordmark />
        </header>
        {failure !== null && <p className="screen__failure">{failure}</p>}
        {renderRoute(route, navigate)}
      </main>

      <nav className="tabbar" aria-label="Navigation principale">
        {NAV_ROUTES.map((candidate) => (
          <button
            key={candidate}
            type="button"
            className={`tabbar__item ${route === candidate ? 'tabbar__item--active' : ''}`}
            aria-current={route === candidate ? 'page' : undefined}
            onClick={() => navigate(candidate)}
          >
            {ROUTE_TITLES[candidate]}
          </button>
        ))}
      </nav>
    </>
  )
}

function renderRoute(route: Route, navigate: (route: Route) => void) {
  switch (route) {
    case 'accueil':
      return <HomeScreen navigate={navigate} />
    case 'journal':
      return <JournalScreen navigate={navigate} />
    case 'historique':
      return <JournalHistoryScreen navigate={navigate} />
    case 'humeur':
      return <MoodScreen />
    case 'compte':
      return <AccountScreen navigate={navigate} />
    case 'recuperation':
      return <RecoveryScreen navigate={navigate} />
    case 'reglages':
      return <SettingsScreen navigate={navigate} />
    case 'aide':
      return <HelpScreen />
    case 'cercle':
      return <CircleScreen navigate={navigate} />
    // Meme ecran, autre volet. Une route plutot qu'un parametre : le routeur n'en
    // porte pas, et un appel reseau supplementaire pour choisir un onglet serait
    // paye par la personne, en donnees mobiles.
    case 'partages':
      return <CircleScreen navigate={navigate} volet="partages" />
    case 'partage':
      return <ShareScreen navigate={navigate} />
    case 'legal':
      return <LegalScreen />
  }
}
