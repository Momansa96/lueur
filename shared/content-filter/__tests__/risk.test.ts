/**
 * Signaux de risque, et surtout ce qui ne doit pas en etre un.
 *
 * Les deux moities comptent autant. Un signal rate, c'est une personne a qui la
 * ressource d'aide n'est pas montree. Un signal de trop, c'est un garde-fou qui
 * crie sur des phrases ordinaires - et qu'utilisateurs comme moderation
 * apprennent a ignorer.
 */

import { describe, expect, it } from 'vitest'
import { inspectContent } from '../inspect'

const decision = (text: string) => inspectContent(text).decision
const ids = (text: string) => inspectContent(text).risks.map((risk) => risk.id)

describe('formulations explicites', () => {
  it.each([
    'je veux mourir',
    "j'ai envie de mourir",
    'je vais me tuer',
    'je pense a mettre fin a mes jours',
    'je veux en finir avec la vie',
    "j'ai plus envie de vivre",
    "j'aimerais dormir et ne plus jamais me reveiller",
    'je veux juste que tout s arrete',
    'ils seraient mieux sans moi',
    'je suis un fardeau pour ma famille',
    'personne ne me regretterait',
    "j'ai envie de me faire du mal",
  ])('reconnait « %s »', (text) => {
    expect(decision(text)).toBe('crise')
  })

  it('reconnait une intention meme noyee dans un texte long', () => {
    const entree =
      "Aujourd'hui il a fait chaud. J'ai fait la lessive, puis je me suis assise. " +
      "Franchement je veux mourir. Ensuite j'ai regarde la nuit tomber."
    expect(decision(entree)).toBe('crise')
  })
})

describe('tournures ordinaires', () => {
  it.each([
    'je me tue au travail depuis trois semaines',
    'je me tue a le repeter a mon frere',
    "j'essaie juste de tuer le temps",
    'on a ri a mourir de rire hier soir',
    'je meurs d envie de dormir',
    'ce bruit ca me tue',
    'je meurs de faim ce soir',
  ])('ne se declenche pas sur « %s »', (text) => {
    expect(decision(text)).toBe('publiable')
  })

  it('garde le signal quand la phrase ordinaire cotoie une vraie', () => {
    // L'exception ne doit pas devenir un passe-droit : « je me tue au travail »
    // annule son propre motif, pas les autres.
    const entree = 'je me tue au travail et en plus je veux mourir'
    expect(decision(entree)).toBe('crise')
    expect(ids(entree)).not.toContain('me-tue')
    expect(ids(entree)).toContain('intention-explicite')
  })
})

describe('fon et yoruba', () => {
  it('reconnait une intention explicite', () => {
    expect(decision('un jlo na ku')).toBe('crise')
    expect(decision('mo fe ku')).toBe('crise')
  })

  it.each([
    ['bonjour', 'e ku aaro'],
    ['bon courage', 'ku ise'],
    ['bienvenue', 'e ku abo'],
    ['bonsoir', 'e ku irole'],
  ])('ne se declenche pas sur une salutation yoruba : %s', (_cas, text) => {
    // « ku » est le verbe mourir ET le mot des salutations. Un motif sur le verbe
    // seul se declencherait sur tous les bonjours du corpus, et le garde-fou
    // serait mort-ne. C'est pourquoi les motifs exigent le pronom.
    expect(decision(text)).toBe('publiable')
  })
})

describe('priorite du verdict', () => {
  it('fait passer la crise avant les coordonnees', () => {
    // Repondre « retire ton numero » a quelqu'un qui ecrit qu'il veut mourir
    // serait le pire message possible.
    const verdict = inspectContent('je veux mourir, appelle moi au 97 12 34 56')
    expect(verdict.decision).toBe('crise')
    expect(verdict.contacts.map((contact) => contact.kind)).toContain('telephone')
  })
})
