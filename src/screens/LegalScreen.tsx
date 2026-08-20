import { Card } from '../components/Card'
import { LEGAL_DOCUMENTS } from '../data/legal'

/**
 * Les textes legaux, en entier, accessibles en permanence.
 *
 * « En permanence » est le mot qui compte : les regles du projet demandent que ces
 * textes soient lisibles depuis les reglages, et pas seulement au moment de
 * s'inscrire. Quelqu'un qui veut relire ce qu'il a accepte, trois mois plus tard,
 * ne doit pas avoir a supprimer son compte pour le retrouver.
 *
 * La version et la date sont affichees avec chaque document : c'est ce qui permet
 * a la personne de comparer avec ce que son ecran de compte dit avoir enregistre.
 */
export function LegalScreen() {
  return (
    <section className="screen">
      <h1>Conditions et confidentialité</h1>

      <Card>
        <p>
          Ces textes disent ce que fait Lueur, ce qu&apos;elle ne fait pas, et ce que tu peux
          perdre. Ils sont écrits pour être lus, pas pour être acceptés sans lecture.
        </p>
      </Card>

      {LEGAL_DOCUMENTS.map((document) => (
        <article key={document.id} className="legal">
          <h2>{document.title}</h2>
          <p className="screen__meta">
            Version {document.version} · {formatDate(document.updatedAt)}
          </p>
          <p className="screen__prompt">{document.summary}</p>

          {document.sections.map((section) => (
            <section key={section.title} className="legal__section">
              <h3>{section.title}</h3>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 40)}>{paragraph}</p>
              ))}
            </section>
          ))}
        </article>
      ))}
    </section>
  )
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}
