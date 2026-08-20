import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Glimmer } from '../components/Glimmer'
import { IconLock } from '../components/icons'
import { isIos, useDisplayMode } from '../hooks/useDisplayMode'

type OnboardingScreenProps = {
  onDone: () => void
}

/**
 * Premier lancement.
 *
 * Deux choses doivent etre dites ici, et pas ailleurs : que Lueur ne remplace pas un
 * accompagnement professionnel, et - sur iOS - que ne pas installer l'application
 * expose a perdre son journal. Le second point n'est pas un conseil d'installation
 * deguise : sans ajout a l'ecran d'accueil, WebKit efface le stockage apres sept
 * jours sans ouverture (D-001). L'expliquer honnetement, sans dramatiser, est la
 * seule facon que la personne fasse le geste en connaissance de cause.
 *
 * C'est le seul ecran qui montre la marque en grand. La lueur y a sa place parce
 * qu'on arrive ici une fois, sans savoir ce qu'est le produit ; la repeter a chaque
 * ouverture volerait ensuite la place du contenu.
 */
export function OnboardingScreen({ onDone }: OnboardingScreenProps) {
  const displayMode = useDisplayMode()
  const showInstall = displayMode === 'browser'

  return (
    <section className="screen">
      <div className="hero">
        <Glimmer />
        <h1>Lueur</h1>
        <p className="hero__tagline">Un espace pour poser ce que tu traverses, à ton rythme.</p>
        {/* Repondue tout de suite, parce que c'est la question qu'on se pose avant
            d'ecrire la premiere ligne - et parce que la reponse est un argument. */}
        <p className="hero__promise">
          <IconLock size={14} />
          Pas d&apos;adresse, pas de nom. Juste toi.
        </p>
      </div>

      <Card title="À lire avant de commencer">
        <p>
          Lueur ne remplace pas un accompagnement professionnel. Si tu traverses une période
          difficile, en parler à un médecin ou à un proche reste ce qui aide le plus.
        </p>
        <p>
          Ce que tu écris ici reste sur ton téléphone. Rien n&apos;est envoyé, rien n&apos;est
          partagé, et personne d&apos;autre ne peut le lire.
        </p>
      </Card>

      {showInstall && (
        <Card tone="warning" title="Ajoute Lueur à ton écran d'accueil">
          {isIos() ? (
            <>
              <p>
                Sur iPhone et iPad, le navigateur peut effacer ce que tu écris si tu n&apos;ouvres
                pas Lueur pendant sept jours. C&apos;est justement ce qui arrive quand une semaine
                est difficile.
              </p>
              <p>
                Pour que rien ne se perde : appuie sur le bouton Partager, puis sur « Sur
                l&apos;écran d&apos;accueil ».
              </p>
            </>
          ) : (
            <p>
              Ajoute Lueur à ton écran d&apos;accueil depuis le menu de ton navigateur : tu
              l&apos;ouvriras plus vite, et elle fonctionnera même sans connexion.
            </p>
          )}
        </Card>
      )}

      <Button onClick={onDone}>Commencer</Button>
    </section>
  )
}
