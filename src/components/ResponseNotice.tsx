import { Button } from './Button'
import { Card } from './Card'

/**
 * « On t'a repondu. »
 *
 * Le seul endroit du produit ou l'application apporte une nouvelle plutot que de
 * proposer un geste. Elle est breve et n'en dit pas plus : le contenu de la reponse
 * se lit dans le cercle, pas en passant sur l'accueil, et un extrait affiche ici
 * s'imposerait a quelqu'un qui n'a peut-etre pas choisi ce moment pour le lire.
 *
 * Aucun bouton « plus tard » : le bandeau disparait quand la reponse a ete
 * reellement affichee, pas quand on l'a chasse. Une nouvelle ecartee sans avoir ete
 * lue est une nouvelle perdue - et c'est la seule chose que le produit promet a
 * quelqu'un qui a partage.
 */

type ResponseNoticeProps = {
  count: number
  onRead: () => void
}

export function ResponseNotice({ count, onRead }: ResponseNoticeProps) {
  return (
    <Card title={count > 1 ? 'On t’a répondu' : 'Quelqu’un t’a répondu'}>
      <p className="screen__hint">
        {count > 1
          ? `${count} réponses sont arrivées sur ce que tu as partagé.`
          : 'Une réponse est arrivée sur ce que tu as partagé.'}
      </p>
      <div className="screen__actions">
        <Button onClick={onRead}>Lire</Button>
      </div>
    </Card>
  )
}
