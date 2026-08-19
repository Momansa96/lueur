import { Button } from './Button'
import { Card } from './Card'
import './ReminderNotice.css'

/**
 * Le rappel, tel qu'il apparait.
 *
 * Rien ici ne compte les jours manques, ne felicite ni ne reproche. Le rappel dit
 * qu'on est a l'heure choisie et propose deux gestes ; il ne juge pas ce qui s'est
 * passe avant, et il n'a d'ailleurs pas cette information - `shouldRemind` ne
 * regarde qu'aujourd'hui, volontairement.
 *
 * « Plus tard » n'est pas un echec : c'est une reponse, et elle vaut pour la
 * journee.
 */

type ReminderNoticeProps = {
  /** Heure choisie, pour la redire telle qu'elle a ete reglee. */
  hour: number
  onWrite: () => void
  onDismiss: () => void
}

export function ReminderNotice({ hour, onWrite, onDismiss }: ReminderNoticeProps) {
  return (
    <Card title="C’est l’heure que tu avais choisie">
      <p className="reminder__hint">
        Tu avais demandé qu’on te le propose vers {String(hour).padStart(2, '0')} h. Rien n’oblige :
        passer une minute suffit.
      </p>
      <div className="reminder__actions">
        <Button onClick={onWrite}>Écrire un mot</Button>
        <Button variant="quiet" onClick={onDismiss}>
          Plus tard
        </Button>
      </div>
    </Card>
  )
}
