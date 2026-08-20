/**
 * Les textes legaux, comme donnee versionnee.
 *
 * Ces tests ne jugent pas la redaction. Ils gardent trois choses qui, si elles
 * lachent, rendent le consentement inutilisable : chaque document porte une
 * version au format attendu, ce qui est envoye au serveur correspond exactement a
 * ce qui est affiche, et les promesses que le produit s'interdit ne sont pas
 * revenues par la porte d'un texte legal.
 */

import { describe, expect, it } from 'vitest'
import { LEGAL_DOCUMENTS, consentPayload, legalDocument } from '../legal'

function texteEntier(): string {
  return LEGAL_DOCUMENTS.flatMap((document) => [
    document.summary,
    ...document.sections.flatMap((section) => [section.title, ...section.paragraphs]),
  ]).join(' ')
}

describe('documents legaux', () => {
  it('porte une version exploitable sur chaque document', () => {
    // Le serveur refuse toute version qui ne ressemble pas a un numero : une
    // version illisible enregistrerait un consentement a rien.
    for (const document of LEGAL_DOCUMENTS) {
      expect(document.version).toMatch(/^\d{1,3}\.\d{1,3}$/)
      expect(document.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(document.sections.length).toBeGreaterThan(3)
    }
  })

  it('envoie au serveur exactement ce qui est affiche', () => {
    // Le defaut qui rendrait la preuve fausse : une version affichee a l'ecran et
    // une autre enregistree. La personne aurait accepte un texte, la base en
    // attesterait un autre.
    const envoye = consentPayload()
    expect(envoye).toHaveLength(LEGAL_DOCUMENTS.length)
    for (const consent of envoye) {
      expect(consent.version).toBe(legalDocument(consent.document).version)
    }
  })

  it('couvre les deux documents, jamais un seul', () => {
    expect(
      consentPayload()
        .map((consent) => consent.document)
        .sort()
    ).toEqual(['cgu', 'confidentialite'])
  })

  it('n annonce aucun delai de traitement des signalements', () => {
    // Un delai annonce sur de la detection de crise est un engagement intenable
    // seul, et il expose. Les textes decrivent ce qui est fait, sans chiffre.
    const tout = texteEntier()
    expect(tout).toContain('aussi vite que possible')
    expect(tout).not.toMatch(/sous \d+\s*(heures?|jours?|h\b)/i)
    expect(tout).not.toMatch(/dans les \d+\s*(heures?|jours?)/i)
  })

  it('ne revendique rien de therapeutique', () => {
    const tout = texteEntier().toLowerCase()
    for (const interdit of ['thérapie', 'thérapeutique', 'traitement médical', 'soigne']) {
      expect(tout).not.toContain(interdit)
    }
    // Et il dit explicitement ce qu'il n'est pas.
    expect(tout).toContain('n’est pas un service de soin')
  })

  it('dit ce qui est perdu, la ou personne ne pense a regarder', () => {
    // C'est la regle du projet : les textes disent ce qu'on perd si l'appareil
    // change ou si le code est oublie. Sans cette phrase, ils sont incomplets.
    const tout = texteEntier()
    expect(tout).toContain('changes de téléphone')
    expect(tout).toContain('perds ton code')
  })

  it('tutoie, comme le reste de l application', () => {
    const tout = texteEntier()
    expect(tout).not.toMatch(/\bvous\b/)
    expect(tout).not.toMatch(/\bvotre\b/)
  })
})
