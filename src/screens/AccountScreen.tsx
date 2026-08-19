import { useCallback, useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { createAccount, deleteAccount } from '../services/account'
import { readLocalAccount, writeLocalAccount } from '../storage/account'
import type { Route } from '../navigation/routes'
import './AccountScreen.css'

/**
 * Compte anonyme : creation, affichage unique du code, suppression.
 *
 * Un compte ne sert qu'au cercle. Le journal et l'humeur restent sur l'appareil
 * (D-001), et l'ecran le dit explicitement : quelqu'un qui note son code en
 * pensant sauvegarder son journal decouvrirait le contraire au pire moment.
 *
 * Le code n'est affiche qu'une fois. Ce n'est pas une precaution de forme : il
 * n'est stocke qu'en hache cote serveur, personne ne peut le reafficher.
 */

type Status = 'chargement' | 'sans-compte' | 'code-affiche' | 'avec-compte'

type AccountScreenProps = {
  navigate: (route: Route) => void
}

export function AccountScreen({ navigate }: AccountScreenProps) {
  const [status, setStatus] = useState<Status>('chargement')
  const [code, setCode] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    readLocalAccount()
      .then((account) => {
        if (cancelled) return
        setStatus(account.linked ? 'avec-compte' : 'sans-compte')
      })
      .catch(() => {
        if (!cancelled) setStatus('sans-compte')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const onCreate = useCallback(() => {
    setBusy(true)
    setFailure(null)
    createAccount()
      .then(async (created) => {
        // Le drapeau local n'est ecrit qu'une fois le code recu. Sur une reponse
        // vide, on n'a rien a montrer : dire « compte cree » serait un mensonge que
        // l'ecran persisterait.
        await writeLocalAccount({ linked: true })
        setCode(created)
        setStatus('code-affiche')
      })
      .catch(() => {
        setFailure("Le compte n'a pas pu etre cree. Reessaie dans un moment.")
      })
      .finally(() => setBusy(false))
  }, [])

  const onDelete = useCallback(() => {
    setBusy(true)
    setFailure(null)
    deleteAccount()
      .then(async () => {
        await writeLocalAccount({ linked: false })
        setStatus('sans-compte')
      })
      .catch(() => {
        setFailure("Le compte n'a pas pu etre supprime. Reessaie dans un moment.")
      })
      .finally(() => setBusy(false))
  }, [])

  const onConfirmNoted = useCallback(() => {
    // Le code sort de la memoire de l'application en meme temps que de l'ecran.
    setCode(null)
    setStatus('avec-compte')
  }, [])

  return (
    <section className="screen">
      <h1>Mon compte</h1>

      {failure !== null && <p className="screen__failure">{failure}</p>}

      {status === 'code-affiche' && code !== null && (
        <>
          <Card tone="warning" title="Note ce code maintenant">
            <p className="account__code">{code}</p>
            <p>
              C&apos;est la seule fois où il s&apos;affiche. Personne ne peut te le renvoyer, pas
              même nous : il n&apos;est pas conservé en clair.
            </p>
            <p>
              Sans lui, tu ne pourras pas retrouver ton compte si tu changes de téléphone ou si tu
              effaces l&apos;application.
            </p>
          </Card>

          <Card title="Ce que ce code ne rend pas">
            <p>
              Il rend ton compte, pas ton journal. Ce que tu écris reste sur ce téléphone et
              n&apos;est envoyé nulle part — donc rien ne le restaure ailleurs.
            </p>
            <p>Pour garder tes entrées, utilise l&apos;export dans les réglages.</p>
          </Card>

          <div className="screen__actions">
            <Button onClick={onConfirmNoted}>Je l&apos;ai noté</Button>
          </div>
        </>
      )}

      {status === 'sans-compte' && (
        <>
          <Card title="À quoi sert un compte">
            <p>
              Un compte te permettra de partager une entrée dans le cercle et de recevoir des
              réponses. Il ne demande ni nom, ni adresse, ni téléphone.
            </p>
            <p>Ton journal et ton humeur restent sur ce téléphone dans tous les cas.</p>
          </Card>

          <div className="screen__actions">
            <Button onClick={onCreate} disabled={busy}>
              {busy ? 'Création…' : 'Créer un compte'}
            </Button>
            <Button variant="quiet" onClick={() => navigate('recuperation')} disabled={busy}>
              J&apos;ai déjà un code
            </Button>
          </div>
        </>
      )}

      {status === 'avec-compte' && (
        <>
          <Card title="Ce navigateur a un compte">
            <p>
              Garde ton code de récupération en lieu sûr. C&apos;est la seule façon de retrouver ce
              compte ailleurs.
            </p>
          </Card>

          <Card tone="warning" title="Supprimer le compte">
            <p>
              Supprime le compte et son historique de cercle. Ton journal et ton humeur, eux,
              restent sur ce téléphone — ils n&apos;ont jamais quitté l&apos;appareil.
            </p>
            <p>Cette action est définitive : le code ne fonctionnera plus.</p>
            <div className="screen__actions">
              <Button variant="quiet" onClick={onDelete} disabled={busy}>
                {busy ? 'Suppression…' : 'Supprimer mon compte'}
              </Button>
            </div>
          </Card>
        </>
      )}
    </section>
  )
}
