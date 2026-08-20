import { useCallback, useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { HelpResources } from '../components/HelpResources'
import { AFFINITY_TAGS, labelOf, type AffinityTag } from '../../shared/affinity-tags'
import { REPORT_REASONS, RESPONSE_MAX_LENGTH, type ReportReason } from '../../shared/circle'
import {
  readFeed,
  readMyShares,
  report,
  respond,
  type FeedEntry,
  type FeedPage,
  type SharedEntry,
} from '../services/circle'
import { markResponsesSeen, markShared } from '../storage/circle-notice'
import { NoAccount } from './ShareScreen'
import type { Route } from '../navigation/routes'
import './CircleScreen.css'

/**
 * Le cercle : lire ce que d'autres partagent, et retrouver ses propres partages.
 *
 * Deux volets dans un seul ecran, parce que ce sont deux gestes du meme endroit et
 * que les volumes sont courts. **Pagination explicite, jamais de defilement
 * infini** : sur ce contenu et ce public, un flux sans fin se parcourt jusqu'a
 * l'epuisement.
 *
 * L'ecran ne dit jamais qui a ecrit quoi - le serveur ne l'envoie pas.
 */

type CircleScreenProps = {
  navigate: (route: Route) => void
}

type Volet = 'flux' | 'partages'

export function CircleScreen({
  navigate,
  volet: initial = 'flux',
}: CircleScreenProps & { volet?: Volet }) {
  const [volet, setVolet] = useState<Volet>(initial)

  return (
    <section className="screen">
      <h1>Cercle</h1>

      <div className="volets" role="tablist" aria-label="Cercle">
        <button
          type="button"
          role="tab"
          aria-selected={volet === 'flux'}
          className={`volet ${volet === 'flux' ? 'volet--actif' : ''}`}
          onClick={() => setVolet('flux')}
        >
          Ce que d&apos;autres partagent
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={volet === 'partages'}
          className={`volet ${volet === 'partages' ? 'volet--actif' : ''}`}
          onClick={() => setVolet('partages')}
        >
          Mes partages
        </button>
      </div>

      {volet === 'flux' ? <Feed navigate={navigate} /> : <MyShares navigate={navigate} />}
    </section>
  )
}

function Feed({ navigate }: CircleScreenProps) {
  const [themes, setThemes] = useState<AffinityTag[]>([])
  const [page, setPage] = useState(1)
  const [content, setContent] = useState<FeedPage | null>(null)
  const [sansCompte, setSansCompte] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [reloads, setReloads] = useState(0)

  // Le vidage du contenu se fait dans les gestes qui declenchent une relecture,
  // pas dans l'effet : remettre l'etat a null depuis un effet enchaine un rendu de
  // plus a chaque page, sur des appareils ou ce rendu se voit.
  useEffect(() => {
    let cancelled = false
    readFeed(themes, page)
      .then((result) => {
        if (cancelled) return
        setSansCompte(result === null)
        setContent(result)
        setFailure(null)
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setFailure(cause instanceof Error ? cause.message : String(cause))
      })
    return () => {
      cancelled = true
    }
  }, [themes, page, reloads])

  const toggleTheme = useCallback((tag: AffinityTag) => {
    // Un changement de filtre ramene a la premiere page : rester en page 3 d'un
    // autre filtre afficherait un vide qu'on prendrait pour un cercle desert.
    setContent(null)
    setPage(1)
    setThemes((current) =>
      current.includes(tag) ? current.filter((candidate) => candidate !== tag) : [...current, tag]
    )
  }, [])

  if (sansCompte) return <NoAccount navigate={navigate} />

  return (
    <>
      <Card title="Filtrer">
        <p className="screen__hint">
          Choisis ce que tu te sens capable de lire. Sans filtre, tout le cercle apparaît.
        </p>
        <ul className="tags">
          {AFFINITY_TAGS.map((tag) => (
            <li key={tag.id}>
              <button
                type="button"
                className={`tag ${themes.includes(tag.id) ? 'tag--active' : ''}`}
                aria-pressed={themes.includes(tag.id)}
                onClick={() => toggleTheme(tag.id)}
              >
                {tag.label}
              </button>
            </li>
          ))}
        </ul>
      </Card>

      {content === null && failure === null && <p>Lecture…</p>}

      {content !== null && content.entrees.length === 0 && (
        <Card>
          <p>
            Rien à lire ici pour l&apos;instant.
            {themes.length > 0 ? ' Essaie sans filtre, ou avec d’autres thèmes.' : ''}
          </p>
        </Card>
      )}

      {content?.entrees.map((entry) => (
        <FeedCard key={entry.id} entry={entry} onChanged={() => setReloads((n) => n + 1)} />
      ))}

      {content !== null && (page > 1 || content.suite) && (
        <div className="screen__actions">
          <Button
            variant="quiet"
            disabled={page === 1}
            onClick={() => {
              setContent(null)
              setPage((n) => n - 1)
            }}
          >
            Page précédente
          </Button>
          <Button
            variant="quiet"
            disabled={!content.suite}
            onClick={() => {
              setContent(null)
              setPage((n) => n + 1)
            }}
          >
            Page suivante
          </Button>
        </div>
      )}

      {failure !== null && (
        <Card tone="warning" title="Le cercle n'a pas répondu">
          <p className="screen__failure">{failure}</p>
        </Card>
      )}
    </>
  )
}

type FeedCardProps = {
  entry: FeedEntry
  onChanged: () => void
}

function FeedCard({ entry, onChanged }: FeedCardProps) {
  const [texte, setTexte] = useState('')
  const [ouvert, setOuvert] = useState(false)
  const [busy, setBusy] = useState(false)
  const [etat, setEtat] = useState<string | null>(null)
  const [crise, setCrise] = useState(false)
  const [signalement, setSignalement] = useState(false)

  const envoyer = useCallback(async () => {
    setBusy(true)
    try {
      const result = await respond(entry.id, texte.trim())
      switch (result.decision) {
        case 'publiee':
          setEtat('Ta réponse est partie.')
          setOuvert(false)
          onChanged()
          break
        case 'en_revue':
          // La promesse de relecture est affichee depuis l'ecran de profil : la
          // taire ici la ferait mentir.
          setEtat('Tes premières réponses sont relues avant d’être transmises.')
          setOuvert(false)
          onChanged()
          break
        case 'crise':
          setCrise(true)
          break
        case 'bloque':
          setEtat('Ta réponse contient de quoi te retrouver ailleurs. Le cercle reste anonyme.')
          break
        case 'sans-compte':
          setEtat('Ta session a expiré.')
          break
        case 'refus':
          setEtat(result.message)
          break
      }
    } catch (cause) {
      setEtat(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }, [entry.id, texte, onChanged])

  const trop = texte.trim().length > RESPONSE_MAX_LENGTH

  return (
    <Card>
      <p className="screen__meta">
        {formatDate(entry.partageeLe)} · {entry.reponses} réponse
        {entry.reponses > 1 ? 's' : ''}
      </p>
      {entry.enAttente && <p className="attente">Personne n’a encore répondu.</p>}
      <p className="screen__entry">{entry.texte}</p>

      <ul className="tags tags--lecture">
        {entry.tags.map((tag) => (
          <li key={tag} className="tag tag--lecture">
            {label(tag)}
          </li>
        ))}
      </ul>

      {crise && (
        <>
          <p>Ce que tu as écrit reste ici. Rien n&apos;a été envoyé.</p>
          <HelpResources />
        </>
      )}

      {etat !== null && <p className="screen__hint">{etat}</p>}

      {!ouvert && !crise && (
        <div className="screen__actions">
          <Button variant="quiet" onClick={() => setOuvert(true)}>
            Répondre
          </Button>
          <Button variant="quiet" onClick={() => setSignalement((open) => !open)}>
            Signaler
          </Button>
        </div>
      )}

      {ouvert && (
        <>
          <label className="screen__label" htmlFor={`reponse-${entry.id}`}>
            Ta réponse
          </label>
          <textarea
            id={`reponse-${entry.id}`}
            className="screen__textarea"
            rows={4}
            value={texte}
            onChange={(event) => setTexte(event.target.value)}
          />
          <p className="screen__hint">
            Dis ce que tu as compris, pas ce qu&apos;il faudrait faire. Être lu est ce qui aide.
          </p>
          {trop && (
            <p className="screen__hint screen__hint--warning">
              {texte.trim().length} / {RESPONSE_MAX_LENGTH} signes.
            </p>
          )}
          <div className="screen__actions">
            <Button onClick={() => void envoyer()} disabled={busy || texte.trim() === '' || trop}>
              {busy ? 'Envoi…' : 'Envoyer'}
            </Button>
            <Button variant="quiet" onClick={() => setOuvert(false)}>
              Annuler
            </Button>
          </div>
        </>
      )}

      {signalement && (
        <ReportForm
          cible="entree"
          id={entry.id}
          onDone={(message) => {
            setEtat(message)
            setSignalement(false)
          }}
        />
      )}
    </Card>
  )
}

type ReportFormProps = {
  cible: 'entree' | 'reponse'
  id: string
  onDone: (message: string) => void
}

function ReportForm({ cible, id, onDone }: ReportFormProps) {
  const [busy, setBusy] = useState(false)

  const envoyer = useCallback(
    async (motif: ReportReason) => {
      setBusy(true)
      try {
        const result = await report(cible, id, motif)
        // Aucun delai annonce : on decrit ce qui est fait, sans chiffre.
        onDone(
          result === 'deja'
            ? 'Tu avais déjà signalé ce contenu. Il est dans la file.'
            : result === 'sans-compte'
              ? 'Ta session a expiré.'
              : result === 'introuvable'
                ? 'Ce contenu n’est plus là.'
                : 'C’est signalé. Une personne le relira, aussi vite que possible.'
        )
      } catch (cause) {
        onDone(cause instanceof Error ? cause.message : String(cause))
      } finally {
        setBusy(false)
      }
    },
    [cible, id, onDone]
  )

  return (
    <fieldset className="screen__fieldset">
      <legend className="screen__label">Pourquoi ?</legend>
      <div className="screen__actions">
        {REPORT_REASONS.map((reason) => (
          <Button
            key={reason.id}
            variant="quiet"
            disabled={busy}
            onClick={() => void envoyer(reason.id)}
          >
            {reason.label}
          </Button>
        ))}
      </div>
    </fieldset>
  )
}

function MyShares({ navigate }: CircleScreenProps) {
  const [entrees, setEntrees] = useState<SharedEntry[] | null>(null)
  const [sansCompte, setSansCompte] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    readMyShares()
      .then(async (result) => {
        if (cancelled) return
        setSansCompte(result === null)
        setEntrees(result)
        if (result === null || result.length === 0) return

        // Vu veut dire affiche. La date retenue est celle de la reponse la plus
        // recente reellement rendue a l'ecran, pas celle du chargement : marquer
        // « lu » sur une lecture qui n'a rien affiche ferait disparaitre le bandeau
        // sans que personne n'ait rien lu.
        await markShared()
        const dates = result.flatMap((entree) => entree.reponses.map((r) => r.recueLe))
        if (dates.length > 0) await markResponsesSeen(dates.reduce((a, b) => (a > b ? a : b)))
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setFailure(cause instanceof Error ? cause.message : String(cause))
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (sansCompte) return <NoAccount navigate={navigate} />

  return (
    <>
      {entrees === null && failure === null && <p>Lecture…</p>}

      {entrees !== null && entrees.length === 0 && (
        <Card>
          <p>Tu n’as encore rien partagé.</p>
          <div className="screen__actions">
            <Button onClick={() => navigate('partage')}>Partager une entrée</Button>
          </div>
        </Card>
      )}

      {entrees?.map((entree) => (
        <Card key={entree.id}>
          <p className="screen__meta">{formatDate(entree.partageeLe)}</p>
          <p className="screen__entry">{entree.texte}</p>

          {entree.reponses.length === 0 ? (
            <p className="screen__hint">Pas encore de réponse.</p>
          ) : (
            entree.reponses.map((reponse) => (
              <blockquote key={reponse.recueLe} className="reponse">
                <p className="screen__entry">{reponse.texte}</p>
                <p className="screen__meta">{formatDate(reponse.recueLe)}</p>
              </blockquote>
            ))
          )}
        </Card>
      ))}

      {entrees !== null && entrees.length > 0 && (
        <div className="screen__actions">
          <Button variant="quiet" onClick={() => navigate('partage')}>
            Partager une autre entrée
          </Button>
        </div>
      )}

      {failure !== null && (
        <Card tone="warning" title="Le cercle n'a pas répondu">
          <p className="screen__failure">{failure}</p>
        </Card>
      )}
    </>
  )
}

/** Libelle d'un tag, en tolerant une valeur qu'une version plus ancienne ne connait pas. */
function label(tag: string): string {
  const known = AFFINITY_TAGS.find((candidate) => candidate.id === tag)
  return known === undefined ? tag : labelOf(known.id)
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })
}
