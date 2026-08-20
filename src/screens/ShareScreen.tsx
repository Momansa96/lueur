import { useCallback, useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { HelpResources } from '../components/HelpResources'
import { AFFINITY_TAGS, MAX_TAGS_PER_ENTRY, type AffinityTag } from '../../shared/affinity-tags'
import { shareEntry, type ShareOutcome } from '../services/circle'
import { readEntries, type JournalEntry } from '../storage/journal'
import { markShared } from '../storage/circle-notice'
import { localDay } from '../utils/local-day'
import type { Route } from '../navigation/routes'
import './CircleScreen.css'

/**
 * Partager une entree du journal dans le cercle.
 *
 * Le partage est une **copie explicite**, jamais une synchronisation : l'entree
 * reste dans le journal local, qui demeure la source (D-001). L'ecran montre le
 * texte exact qui va partir avant de l'envoyer - « ce que tu partages » n'est pas
 * une formule, c'est ce qu'on lit a l'ecran.
 *
 * Le garde-fou de crise s'affiche **avant tout appel reseau** et quel que soit son
 * sort : le service inspecte le texte sur l'appareil. Hors ligne, la ressource
 * d'aide apparait quand meme.
 */

type ShareScreenProps = {
  navigate: (route: Route) => void
}

type Step = 'chargement' | 'choix' | 'themes' | 'resultat'

export function ShareScreen({ navigate }: ShareScreenProps) {
  const [entries, setEntries] = useState<JournalEntry[]>([])
  const [step, setStep] = useState<Step>('chargement')
  const [chosen, setChosen] = useState<JournalEntry | null>(null)
  const [tags, setTags] = useState<AffinityTag[]>([])
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    readEntries()
      .then((result) => {
        if (cancelled) return
        setEntries(result)
        setStep('choix')
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setFailure(cause instanceof Error ? cause.message : String(cause))
        setStep('choix')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const toggleTag = useCallback((tag: AffinityTag) => {
    setTags((current) =>
      current.includes(tag)
        ? current.filter((candidate) => candidate !== tag)
        : current.length >= MAX_TAGS_PER_ENTRY
          ? current
          : [...current, tag]
    )
  }, [])

  const send = useCallback(async () => {
    if (chosen === null || tags.length === 0) return
    setBusy(true)
    try {
      // Le jour est celui de l'appareil : le quota quotidien se compte dans le
      // fuseau de la personne, jamais en UTC.
      const result = await shareEntry(chosen.text, tags, localDay(new Date()))
      // C'est ce drapeau qui autorise l'accueil a demander s'il y a des reponses.
      // Sans partage, aucun appel reseau n'est fait au lancement.
      if (result.decision === 'publiee') await markShared().catch(() => undefined)
      setOutcome(result)
      setStep('resultat')
      setFailure(null)
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }, [chosen, tags])

  const restart = useCallback(() => {
    setOutcome(null)
    setChosen(null)
    setTags([])
    setStep('choix')
  }, [])

  if (step === 'chargement') {
    return (
      <section className="screen">
        <h1>Partager dans le cercle</h1>
        <p>Lecture…</p>
      </section>
    )
  }

  if (step === 'resultat' && outcome !== null) {
    return (
      <section className="screen">
        <h1>Partager dans le cercle</h1>
        <ShareResult outcome={outcome} onRestart={restart} navigate={navigate} />
      </section>
    )
  }

  return (
    <section className="screen">
      <h1>Partager dans le cercle</h1>

      {step === 'choix' && (
        <>
          <Card>
            <p>
              Choisis une entrée de ton journal. Elle sera <strong>copiée</strong> vers le cercle :
              l&apos;original reste sur ce téléphone.
            </p>
            <p className="screen__hint">
              D&apos;autres personnes la liront sans savoir qui tu es. Elle disparaît du cercle au
              bout de 90 jours, et supprimer ton compte l&apos;efface tout de suite.
            </p>
          </Card>

          {entries.length === 0 ? (
            <Card>
              <p>Tu n&apos;as encore rien écrit.</p>
              <Button onClick={() => navigate('journal')}>Écrire une entrée</Button>
            </Card>
          ) : (
            entries.map((entry) => (
              <Card key={entry.id}>
                <p className="screen__meta">{formatDate(entry.createdAt)}</p>
                <p className="screen__prompt">{entry.prompt}</p>
                <p className="screen__entry">{entry.text}</p>
                <div className="screen__actions">
                  <Button
                    variant="quiet"
                    onClick={() => {
                      setChosen(entry)
                      setStep('themes')
                    }}
                  >
                    Partager celle-ci
                  </Button>
                </div>
              </Card>
            ))
          )}
        </>
      )}

      {step === 'themes' && chosen !== null && (
        <>
          <Card title="Ce qui part">
            {/* Le texte exact, en entier. Un resume ferait dire a la personne oui a
                quelque chose qu'elle n'a pas relu. */}
            <p className="screen__entry">{chosen.text}</p>
          </Card>

          <Card title="De quoi ça parle">
            <p className="screen__hint">
              Un à trois thèmes. Ils servent aux Oreilles à choisir ce qu&apos;elles se sentent
              capables de lire.
            </p>
            <ul className="tags">
              {AFFINITY_TAGS.map((tag) => {
                const active = tags.includes(tag.id)
                const full = !active && tags.length >= MAX_TAGS_PER_ENTRY
                return (
                  <li key={tag.id}>
                    <button
                      type="button"
                      className={`tag ${active ? 'tag--active' : ''}`}
                      aria-pressed={active}
                      disabled={full}
                      onClick={() => toggleTag(tag.id)}
                    >
                      {tag.label}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Card>

          <div className="screen__actions">
            <Button onClick={() => void send()} disabled={busy || tags.length === 0}>
              {busy ? 'Envoi…' : 'Partager'}
            </Button>
            <Button variant="quiet" onClick={restart}>
              Choisir une autre entrée
            </Button>
          </div>
        </>
      )}

      {failure !== null && (
        <Card tone="warning" title="Ça n'a pas abouti">
          <p className="screen__failure">{failure}</p>
        </Card>
      )}
    </section>
  )
}

type ShareResultProps = {
  outcome: ShareOutcome
  onRestart: () => void
  navigate: (route: Route) => void
}

function ShareResult({ outcome, onRestart, navigate }: ShareResultProps) {
  switch (outcome.decision) {
    case 'publiee':
      return (
        <Card title="C'est partagé">
          <p>
            Ton entrée est dans le cercle. Les réponses, s&apos;il y en a, apparaîtront dans « Mes
            partages ».
          </p>
          <div className="screen__actions">
            <Button onClick={() => navigate('partages')}>Voir mes partages</Button>
          </div>
        </Card>
      )

    case 'crise':
      // Ni refus, ni jugement, ni explication de ce qui a « declenche » quoi. La
      // ressource d'aide passe avant tout le reste de l'ecran.
      return (
        <>
          <Card tone="crise">
            <p>Ce que tu as écrit reste ici, sur ton téléphone. Rien n&apos;a été envoyé.</p>
            <p>Si tu veux parler à quelqu&apos;un maintenant, ces lignes existent pour ça.</p>
          </Card>
          <HelpResources />
          <div className="screen__actions">
            <Button variant="quiet" onClick={onRestart}>
              Revenir
            </Button>
          </div>
        </>
      )

    case 'bloque':
      return (
        <Card tone="warning" title="Des coordonnées dans le texte">
          <p>
            Ton entrée contient de quoi te retrouver en dehors de Lueur — un numéro, un lien, un
            pseudo. Le cercle est anonyme des deux côtés, c&apos;est ce qui le rend tenable.
          </p>
          <p className="screen__hint">
            Modifie l&apos;entrée dans ton journal, puis reviens la partager.
          </p>
          <div className="screen__actions">
            <Button onClick={() => navigate('historique')}>Aller à mes entrées</Button>
            <Button variant="quiet" onClick={onRestart}>
              Revenir
            </Button>
          </div>
        </Card>
      )

    case 'quota':
      return (
        <Card title="Une entrée par jour">
          <p>Tu as déjà partagé aujourd&apos;hui. Ton journal, lui, n&apos;a pas de limite.</p>
          <div className="screen__actions">
            <Button variant="quiet" onClick={onRestart}>
              Revenir
            </Button>
          </div>
        </Card>
      )

    case 'sans-compte':
      return <NoAccount navigate={navigate} />

    case 'refus':
      return (
        <Card tone="warning" title="Ça n'a pas abouti">
          <p>{outcome.message}</p>
          <div className="screen__actions">
            <Button variant="quiet" onClick={onRestart}>
              Revenir
            </Button>
          </div>
        </Card>
      )
  }
}

export function NoAccount({ navigate }: { navigate: (route: Route) => void }) {
  return (
    <Card title="Le cercle demande un compte">
      <p>
        Un compte anonyme, sans nom ni adresse. Il sert à te rendre tes partages et les réponses
        reçues si tu changes de téléphone.
      </p>
      <p className="screen__hint">Ton journal et ton humeur restent sur cet appareil.</p>
      <div className="screen__actions">
        <Button onClick={() => navigate('compte')}>Créer un compte</Button>
      </div>
    </Card>
  )
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })
}
