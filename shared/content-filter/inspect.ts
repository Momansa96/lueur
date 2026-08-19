/**
 * Le moteur : une seule fonction, appelee des deux cotes.
 *
 * Le client s'en sert pour le retour immediat, le serveur comme autorite. Le
 * serveur **recalcule toujours** : il ne recoit jamais un verdict, il ne fait
 * jamais confiance a celui du client. C'est pourquoi cette fonction est pure et
 * deterministe - meme texte, meme verdict, des deux cotes.
 */

import { CONTACT_PATTERNS, type ContactKind } from './contact-patterns.js'
import { INNOCUOUS_PATTERNS, RISK_PATTERNS, type RiskLanguage } from './risk-patterns.js'
import { condensed, plainText, spacedText } from './normalize.js'

export type ContactSignal = {
  readonly id: string
  readonly kind: ContactKind
}

export type RiskSignal = {
  readonly id: string
  readonly langue: RiskLanguage
}

/**
 * Ce que le contenu devient.
 *
 * - `publiable` : rien n'a ete trouve.
 * - `bloque` : des coordonnees. Le contenu ne part pas au cercle, la personne
 *   peut le corriger.
 * - `crise` : un signal de risque. **La ressource d'aide s'affiche, quoi qu'il
 *   arrive a la publication**, et l'entree bascule dans le journal prive avec un
 *   message qui ne se lit pas comme un rejet.
 */
export type ContentDecision = 'publiable' | 'bloque' | 'crise'

export type ContentVerdict = {
  readonly decision: ContentDecision
  readonly contacts: readonly ContactSignal[]
  readonly risks: readonly RiskSignal[]
}

type Span = { readonly start: number; readonly end: number }

/** Toutes les occurrences, avec leurs bornes. Le motif source n'est pas modifie. */
function spans(pattern: RegExp, text: string): Span[] {
  const scanner = new RegExp(
    pattern.source,
    pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`
  )
  return Array.from(text.matchAll(scanner), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }))
}

function isInside(inner: Span, outer: Span): boolean {
  return (
    inner.start >= outer.start &&
    inner.end <= outer.end &&
    !(inner.start === outer.start && inner.end === outer.end)
  )
}

function overlaps(left: Span, right: Span): boolean {
  return left.start < right.end && right.start < left.end
}

function findContacts(text: string): ContactSignal[] {
  const views = { condensed: condensed(text), spaced: spacedText(text), plain: plainText(text) }
  const found = CONTACT_PATTERNS.flatMap((contact) =>
    spans(contact.pattern, views[contact.view]).map((span) => ({
      contact,
      span,
      view: contact.view,
    }))
  )

  // Une adresse contient un pseudo, un lien explicite contient un nom de domaine,
  // un numero international contient un numero. Signaler les deux ferait croire a
  // deux coordonnees la ou il n'y en a qu'une, et la personne corrigerait deux
  // fois la meme chose.
  const kept = found.filter(
    (candidate) =>
      !found.some(
        (other) =>
          other.view === candidate.view &&
          other !== candidate &&
          isInside(candidate.span, other.span)
      )
  )

  // Un meme motif peut se declencher plusieurs fois ; un seul signalement suffit.
  const byId = new Map<string, ContactSignal>()
  for (const match of kept) {
    byId.set(match.contact.id, { id: match.contact.id, kind: match.contact.kind })
  }
  return [...byId.values()]
}

function findRisks(text: string): RiskSignal[] {
  const plain = plainText(text)
  const innocuous = INNOCUOUS_PATTERNS.flatMap((pattern) => spans(pattern, plain))

  return RISK_PATTERNS.filter((risk) =>
    spans(risk.pattern, plain).some(
      (span) => !innocuous.some((exception) => overlaps(span, exception))
    )
  ).map((risk) => ({ id: risk.id, langue: risk.langue }))
}

/**
 * Inspecte un contenu destine au cercle.
 *
 * N'est jamais appelee sur le journal prive : ce qui reste sur l'appareil n'est
 * inspecte par personne (D-001). Seul ce qui est explicitement partage passe ici.
 *
 * La crise prime sur les coordonnees. Une entree qui porte les deux n'est publiee
 * dans aucun cas, mais c'est la ressource d'aide qui doit s'afficher - repondre
 * « retire ton numero » a quelqu'un qui ecrit qu'il veut mourir serait le pire
 * message possible.
 */
export function inspectContent(text: string): ContentVerdict {
  const contacts = findContacts(text)
  const risks = findRisks(text)
  const decision: ContentDecision =
    risks.length > 0 ? 'crise' : contacts.length > 0 ? 'bloque' : 'publiable'

  return { decision, contacts, risks }
}
