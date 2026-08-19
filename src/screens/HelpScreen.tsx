import { Card } from '../components/Card'
import { HelpResources } from '../components/HelpResources'

/**
 * Ecran d'aide, accessible en permanence depuis les reglages.
 *
 * Il existe avant le garde-fou de crise, et c'est volontaire : quelqu'un peut
 * avoir besoin d'un numero sans etre passe par une entree partagee, et rien dans
 * l'application ne doit dependre du cercle pour donner acces a de l'aide.
 *
 * Le texte ne promet rien qu'on ne tienne pas. Pas de « tu n'es pas seul », pas de
 * revendication therapeutique : une phrase de reconfort ecrite par un produit ne
 * console personne et abime la credibilite du reste de l'ecran.
 */
export function HelpScreen() {
  return (
    <section className="screen">
      <h1>Parler à quelqu’un</h1>

      <Card>
        <p>
          Ces numéros ne sont pas ceux de l’application : ce sont des structures au Bénin, avec des
          personnes au bout du fil.
        </p>
        <p>Ce que tu écris ici ne leur est jamais transmis.</p>
      </Card>

      <HelpResources />
    </section>
  )
}
