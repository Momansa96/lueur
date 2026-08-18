import { useCallback, useMemo, useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { JOURNAL_PROMPTS, promptForDay } from '../data/prompts'
import { JOURNAL_MAX_LENGTH, saveEntry } from '../storage/journal'
import { localDay } from '../utils/local-day'
import type { Route } from '../navigation/routes'

type JournalScreenProps = {
  navigate: (route: Route) => void
}

/**
 * Journal guide.
 *
 * On entre par une question, jamais par un champ vide : la page blanche est ce qui
 * fait renoncer. La question du jour est stable - elle ne change pas d'un
 * rafraichissement a l'autre - et il reste possible d'en demander une autre.
 */
export function JournalScreen({ navigate }: JournalScreenProps) {
  const today = useMemo(() => localDay(new Date()), [])
  const [promptIndex, setPromptIndex] = useState<number | null>(null)
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const prompt =
    promptIndex === null
      ? promptForDay(today)
      : (JOURNAL_PROMPTS[promptIndex % JOURNAL_PROMPTS.length] as string)

  const nextPrompt = useCallback(() => {
    setPromptIndex((current) => (current === null ? 1 : current + 1))
  }, [])

  const tooLong = text.trim().length > JOURNAL_MAX_LENGTH
  const canSave = text.trim().length > 0 && !tooLong && !saving

  const save = useCallback(async () => {
    setSaving(true)
    try {
      await saveEntry({ prompt, text })
      // Le succes ne s'affiche qu'ici, apres validation de la transaction.
      setSaved(true)
      setText('')
      setFailure(null)
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setSaving(false)
    }
  }, [prompt, text])

  if (saved) {
    return (
      <section className="screen">
        <h1>C&apos;est enregistré</h1>
        <Card>
          <p>Ton entrée est gardée sur ton téléphone.</p>
          <div className="screen__actions">
            <Button onClick={() => navigate('historique')}>Relire mes entrées</Button>
            <Button variant="quiet" onClick={() => setSaved(false)}>
              Écrire encore
            </Button>
          </div>
        </Card>
      </section>
    )
  }

  return (
    <section className="screen">
      <h1>Écrire</h1>

      <Card title={prompt}>
        <label className="screen__label" htmlFor="journal-text">
          Prends le temps qu&apos;il te faut.
        </label>
        <textarea
          id="journal-text"
          className="screen__textarea"
          value={text}
          rows={10}
          onChange={(event) => setText(event.target.value)}
          placeholder="Écris ici…"
        />

        {/* Le compteur n'apparait qu'a l'approche de la limite : afficher en
            permanence combien il reste de caracteres transforme l'ecriture en
            exercice contraint. */}
        {text.length > JOURNAL_MAX_LENGTH * 0.8 && (
          <p className={`screen__hint ${tooLong ? 'screen__hint--warning' : ''}`}>
            {text.trim().length} / {JOURNAL_MAX_LENGTH} caractères
            {tooLong ? ' — il faudra raccourcir un peu pour enregistrer.' : ''}
          </p>
        )}

        <div className="screen__actions">
          <Button onClick={() => void save()} disabled={!canSave}>
            Enregistrer
          </Button>
          <Button variant="quiet" onClick={nextPrompt}>
            Une autre question
          </Button>
        </div>
      </Card>

      {failure !== null && (
        <Card tone="warning" title="Ça n'a pas été enregistré">
          <p>Ton texte est toujours là. Réessaie dans un moment.</p>
          <p className="screen__failure">{failure}</p>
        </Card>
      )}
    </section>
  )
}
