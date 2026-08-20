import { HELP_RESOURCES } from '../data/help-resources'
import { isOpenAt } from '../utils/opening-hours'
import { IconPhone } from './icons'
import './HelpResources.css'

/**
 * Les ressources d'aide, avec ce qui repond maintenant.
 *
 * Composant unique, trois usages : l'ecran d'aide accessible en permanence, le
 * garde-fou de crise au moment de partager, et le meme garde-fou au moment de
 * repondre a quelqu'un. Une seule implementation, pour que le pire moment ne tombe
 * pas sur la version qu'on a oublie de mettre a jour.
 *
 * L'etat d'ouverture est calcule a l'affichage et jamais mis en cache : une page
 * laissee ouverte une heure afficherait sinon une disponibilite perimee.
 */

type HelpResourcesProps = {
  /** Injectable pour les tests ; l'ecran passe l'heure courante. */
  now?: Date
}

export function HelpResources({ now = new Date() }: HelpResourcesProps) {
  return (
    <ul className="help">
      {HELP_RESOURCES.map((resource) => {
        const open = isOpenAt(resource.schedule, now)
        return (
          <li key={resource.id} className="help__item">
            <h3 className="help__name">{resource.name}</h3>
            <p className="help__what">{resource.what}</p>

            <p className={`help__state help__state--${open ? 'ouvert' : 'ferme'}`}>
              {open ? 'Quelqu’un répond maintenant.' : 'Fermé à cette heure-ci.'}
            </p>

            <ul className="help__numbers">
              {resource.numbers.map((number) => (
                <li key={number.dial}>
                  {/* Le numero reste appelable meme hors des heures : quelqu'un peut
                      vouloir le noter pour demain, ou tenter quand meme. */}
                  <a className="help__dial" href={`tel:${number.dial}`}>
                    <IconPhone size={18} />
                    {number.label}
                  </a>
                </li>
              ))}
            </ul>

            <p className="help__hours">{resource.hours}</p>
            {resource.note !== undefined && <p className="help__note">{resource.note}</p>}
          </li>
        )
      })}
    </ul>
  )
}
