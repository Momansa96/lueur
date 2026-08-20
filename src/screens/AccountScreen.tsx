import { useCallback, useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import {
  PROFILE_TYPES,
  createAccount,
  deleteAccount,
  readProfile,
  updateProfile,
  type ProfileType,
} from '../services/account'
import { readLocalAccount, writeLocalAccount } from '../storage/account'
import { LEGAL_DOCUMENTS, consentPayload } from '../data/legal'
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

/**
 * Les deux profils, dits avec les mots de la personne et non ceux du modele.
 *
 * Le profil ne donne toujours aucun droit : le cercle est ouvert aux deux, et une
 * personne qui traverse quelque chose peut tout autant repondre a quelqu'un.
 * L'engagement pris ici sur la relecture des premieres reponses, lui, est tenu
 * depuis le jalon 4 - la file de moderation porte cette troisieme origine.
 */
const PROFILES: Record<ProfileType, { title: string; detail: string }> = {
  partage: {
    title: 'Je traverse quelque chose',
    detail: 'Tu écris pour toi, et tu peux partager une entrée dans le cercle quand tu le veux.',
  },
  oreille: {
    title: 'Je suis une Oreille',
    detail:
      "Tu viens surtout pour répondre à ce que d'autres partagent. Tes premières réponses sont relues par une personne avant d'être transmises.",
  },
}

type AccountScreenProps = {
  navigate: (route: Route) => void
}

export function AccountScreen({ navigate }: AccountScreenProps) {
  const [status, setStatus] = useState<Status>('chargement')
  const [code, setCode] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [profile, setProfile] = useState<ProfileType | null>(null)
  const [profileFailure, setProfileFailure] = useState<string | null>(null)
  const [accepted, setAccepted] = useState(false)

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

  useEffect(() => {
    // Le profil vit cote serveur : il n'a de sens que pour un navigateur dont la
    // session tient encore. Un drapeau local « ce navigateur a un compte » ne
    // suffit pas a l'affirmer, d'ou la lecture reelle.
    if (status !== 'avec-compte') return
    let cancelled = false
    readProfile()
      .then((current) => {
        if (!cancelled) setProfile(current)
      })
      .catch(() => {
        if (!cancelled) setProfileFailure("Ton profil n'a pas pu être lu. Réessaie plus tard.")
      })
    return () => {
      cancelled = true
    }
  }, [status])

  const onChooseProfile = useCallback(
    (chosen: ProfileType) => {
      if (chosen === profile || busy) return
      setBusy(true)
      setProfileFailure(null)
      updateProfile(chosen)
        .then((written) => {
          // Ce qui s'affiche coche est ce que le serveur dit avoir ecrit, pas ce
          // qui vient d'etre clique.
          setProfile(written)
        })
        .catch(() => {
          setProfileFailure("Le changement n'a pas été enregistré. Réessaie dans un moment.")
        })
        .finally(() => setBusy(false))
    },
    [busy, profile]
  )

  const onCreate = useCallback(() => {
    setBusy(true)
    setFailure(null)
    // Les versions acceptees partent avec la creation, dans la meme requete : un
    // appel separe laisserait une fenetre ou le compte existe sans la preuve de
    // l'accord qui l'a autorise.
    createAccount(consentPayload())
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
        // Le profil sort de l'ecran avec le compte : le laisser afficherait celui
        // d'un compte qui n'existe plus, et il resterait la pendant la lecture du
        // suivant si la personne en recree un.
        setProfile(null)
        setProfileFailure(null)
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
              Un compte te permet de partager une entrée dans le cercle et de recevoir des réponses.
              Il ne demande ni nom, ni adresse, ni téléphone.
            </p>
            <p>Ton journal et ton humeur restent sur ce téléphone dans tous les cas.</p>
          </Card>

          {/* Une seule case, deux documents. Deux cases feraient croire qu'on peut
              accepter l'un sans l'autre, ce qui n'est pas vrai : le compte n'existe
              pas sans les deux. La case n'est jamais precochee - un consentement
              precoche n'est pas un consentement. */}
          <Card title="Avant de créer ton compte">
            <p>
              Deux textes disent ce que Lueur fait de ce que tu partages, et ce que tu peux perdre.
              Ils sont courts, et ils sont écrits pour être lus.
            </p>
            <div className="screen__actions">
              <Button variant="quiet" onClick={() => navigate('legal')} disabled={busy}>
                Lire les deux textes
              </Button>
            </div>

            <label className="consent">
              <input
                type="checkbox"
                checked={accepted}
                disabled={busy}
                onChange={(event) => setAccepted(event.target.checked)}
              />
              <span className="consent__text">
                J&apos;ai lu et j&apos;accepte les conditions d&apos;utilisation (version{' '}
                {LEGAL_DOCUMENTS[0]?.version}) et la politique de confidentialité (version{' '}
                {LEGAL_DOCUMENTS[1]?.version}). J&apos;ai 18 ans ou plus.
              </span>
            </label>

            <p className="screen__hint">
              Tu pourras retirer cet accord à tout moment en supprimant ton compte, depuis cet
              écran. C&apos;est immédiat, et ça demande le même nombre de gestes.
            </p>
          </Card>

          <div className="screen__actions">
            <Button onClick={onCreate} disabled={busy || !accepted}>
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

          <Card title="Ton profil">
            <p>
              Dis simplement d&apos;où tu viens. Tu peux en changer quand tu veux, et ça ne change
              rien à ton journal.
            </p>

            {profileFailure !== null && <p className="screen__failure">{profileFailure}</p>}

            {profile === null && profileFailure === null && <p>Lecture…</p>}

            {profile !== null && (
              <ul className="profile">
                {PROFILE_TYPES.map((candidate) => (
                  <li key={candidate}>
                    <button
                      type="button"
                      className={`profile__choice${
                        profile === candidate ? ' profile__choice--active' : ''
                      }`}
                      aria-pressed={profile === candidate}
                      disabled={busy}
                      onClick={() => onChooseProfile(candidate)}
                    >
                      <span className="profile__title">{PROFILES[candidate].title}</span>
                      <span className="profile__detail">{PROFILES[candidate].detail}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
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
