/**
 * Coordonnees : les formes d'evitement, et les faux positifs a ne pas creer.
 *
 * Chaque cas d'evitement teste ici correspond a une facon reelle de faire sortir
 * quelqu'un du cercle. Les cas « laisse passer » comptent autant : un filtre qui
 * bloque une phrase ordinaire apprend aux gens a le contourner.
 */

import { describe, expect, it } from 'vitest'
import { inspectContent } from '../inspect'

const kinds = (text: string) => inspectContent(text).contacts.map((contact) => contact.kind)

describe('numeros', () => {
  it.each([
    ['brut', 'mon numero 97123456'],
    ['espace', 'appelle moi au 97 12 34 56'],
    ['pointille', 'ecris moi 97.12.34.56'],
    ['international', 'joignable au +229 01 97 12 34 56'],
    ['en toutes lettres', 'zero un quatre-vingt-dix-sept douze trente-quatre cinquante-six'],
    ['moitie lettres', 'zero un 97 douze 34 cinquante-six'],
  ])('attrape un numero %s', (_cas, text) => {
    expect(kinds(text)).toContain('telephone')
  })

  it.each([
    ['une annee et un age', 'en 2026 j aurai vingt sept ans'],
    ['une heure', 'je me reveille a 5h30 tous les jours'],
    ['un montant', 'il me reste 15000 francs pour le mois'],
  ])('laisse passer %s', (_cas, text) => {
    expect(kinds(text)).not.toContain('telephone')
  })
})

describe('adresses et liens', () => {
  it.each([
    ['adresse brute', 'ecris a jean.dupont@gmail.com'],
    ['adresse en toutes lettres', 'jean point dupont arobase gmail point com'],
    ['adresse espacee', 'j e a n @ g m a i l . c o m'],
  ])('attrape une adresse %s', (_cas, text) => {
    expect(kinds(text)).toContain('courriel')
  })

  it.each([
    ['lien complet', 'va voir https://exemple.com/moi'],
    ['sans protocole', 'www.exemple.com'],
    ['domaine seul', 'retrouve moi sur exemple.bj'],
    ['ecrit en toutes lettres', 'exemple point com'],
  ])('attrape un lien %s', (_cas, text) => {
    expect(kinds(text)).toContain('lien')
  })

  it('ne prend pas une phrase ponctuee pour un domaine', () => {
    // La condensation recolle « fini.commencer » ; sans limite de mot apres
    // l'extension, toute phrase deviendrait un lien.
    expect(kinds('c est fini.commencer demain sera dur')).not.toContain('lien')
  })
})

describe('reseaux sociaux', () => {
  it('attrape un pseudo', () => {
    expect(kinds('mon pseudo c est @monpseudo')).toContain('reseau')
  })

  it('attrape une plateforme accompagnee d un identifiant', () => {
    expect(kinds('ajoute moi sur whatsapp 97123456')).toContain('reseau')
    expect(kinds('instagram @monpseudo')).toContain('reseau')
  })

  it('laisse passer une plateforme simplement nommee', () => {
    // Raconter qu'on a vu quelque chose sur facebook n'est pas donner ses
    // coordonnees. Bloquer ca rendrait le cercle impraticable.
    expect(kinds('j ai vu une video sur facebook qui m a fait pleurer')).not.toContain('reseau')
  })
})

describe('verdict', () => {
  it('bloque sans crier a la crise', () => {
    const verdict = inspectContent('appelle moi au 97 12 34 56')
    expect(verdict.decision).toBe('bloque')
    expect(verdict.risks).toEqual([])
  })

  it('ne signale qu une fois une coordonnee vue plusieurs fois', () => {
    const verdict = inspectContent('97123456 et aussi 98765432')
    expect(verdict.contacts.filter((contact) => contact.kind === 'telephone')).toHaveLength(1)
  })

  it('ne signale pas deux fois une adresse et le pseudo qu elle contient', () => {
    const verdict = inspectContent('jean.dupont@gmail.com')
    expect(verdict.contacts.map((contact) => contact.id)).toEqual(['courriel'])
  })

  it('laisse passer une entree ordinaire', () => {
    const verdict = inspectContent(
      "Aujourd'hui j'ai reussi a sortir acheter du pain. Le vendeur m'a souri."
    )
    expect(verdict).toEqual({ decision: 'publiable', contacts: [], risks: [] })
  })
})
