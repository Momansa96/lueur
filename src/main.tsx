import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Splash } from './components/Splash'
import './theme/theme.css'

const container = document.getElementById('root')
if (container === null) {
  throw new Error(
    "Element racine introuvable : index.html doit exposer un noeud d'identifiant root"
  )
}

// L'allumage est monte a cote de l'application, pas dedans : elle recouvre tous
// les etats du demarrage - y compris l'ecran vide de la lecture des reglages et
// l'ecran d'accueil du premier lancement - et se demonte toute seule ensuite.
createRoot(container).render(
  <StrictMode>
    <Splash />
    <App />
  </StrictMode>
)

// Le service worker ne met en cache que la coquille applicative. Il ne doit jamais
// mettre en cache de donnees : celles-ci vivent en IndexedDB, qui est la source de
// verite (D-001). Un cache de reponses creerait une seconde copie, divergente.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((cause: unknown) => {
      // Echec non bloquant : l'application fonctionne en ligne sans service worker.
      // Motif greppable pour retrouver le cas dans une console remontee par un testeur.
      console.warn('LUEUR_SW_ENREGISTREMENT_ECHEC', cause)
    })
  })
}
