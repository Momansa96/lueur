import { useCallback, useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { recoverAccount } from '../services/account'
import { writeLocalAccount } from '../storage/account'
import type { Route } from '../navigation/routes'

/**
 * Recuperation d'un compte a partir du code.
 *
 * **Un seul message d'echec**, quelle que soit la cause : format invalide, prefixe
 * inconnu, mots faux, trop de tentatives. Le serveur ne distingue deja pas les
 * causes, et le temps de reponse est egalise cote serveur ; distinguer ici
 * annulerait les deux precautions d'un coup.
 */
const FAILURE = 'Ce code ne correspond à aucun compte.'

type RecoveryScreenProps = {
  navigate: (route: Route) => void
}

export function RecoveryScreen({ navigate }: RecoveryScreenProps) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const onSubmit = useCallback(() => {
    setBusy(true)
    setFailure(null)
    recoverAccount(code)
      .then(async (recovered) => {
        if (!recovered) {
          setFailure(FAILURE)
          return
        }
        // Le drapeau local n'est ecrit qu'apres confirmation du serveur.
        await writeLocalAccount({ linked: true })
        navigate('compte')
      })
      .catch(() => setFailure(FAILURE))
      .finally(() => setBusy(false))
  }, [code, navigate])

  return (
    <section className="screen">
      <h1>Retrouver mon compte</h1>

      <Card>
        <label className="screen__label" htmlFor="code">
          Ton code de récupération
        </label>
        <textarea
          id="code"
          className="screen__input"
          rows={3}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="lueur-…"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <p className="screen__hint">
          Les majuscules et les accents n&apos;ont pas d&apos;importance.
        </p>

        {failure !== null && <p className="screen__failure">{failure}</p>}

        <div className="screen__actions">
          <Button onClick={onSubmit} disabled={busy || code.trim() === ''}>
            {busy ? 'Vérification…' : 'Retrouver mon compte'}
          </Button>
          <Button variant="quiet" onClick={() => navigate('compte')} disabled={busy}>
            Retour
          </Button>
        </div>
      </Card>

      <Card title="Ce que la récupération rend">
        <p>
          Ton compte et ton historique de cercle. Pas ton journal : il est resté sur l&apos;appareil
          où tu l&apos;as écrit, et il n&apos;en est jamais parti.
        </p>
      </Card>
    </section>
  )
}
