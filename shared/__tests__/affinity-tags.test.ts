import { describe, expect, it } from 'vitest'
import {
  AFFINITY_TAGS,
  MAX_TAGS_PER_ENTRY,
  isAffinityTag,
  labelOf,
  parseAffinityTags,
} from '../affinity-tags'

describe('la liste des tags', () => {
  it('reste fermee et courte', () => {
    expect(AFFINITY_TAGS.length).toBeGreaterThanOrEqual(10)
    expect(AFFINITY_TAGS.length).toBeLessThanOrEqual(15)
  })

  it('n’a ni identifiant ni libellé en double', () => {
    const ids = AFFINITY_TAGS.map((tag) => tag.id)
    const labels = AFFINITY_TAGS.map((tag) => tag.label)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(labels).size).toBe(labels.length)
  })

  // Ces identifiants partent en base et reviennent des mois plus tard. Un accent ou
  // une majuscule glissee dans l'un d'eux se recopierait mal quelque part - une URL
  // de filtre, un script de reprise - et l'entree deviendrait introuvable.
  it('porte des identifiants au format persisté', () => {
    for (const tag of AFFINITY_TAGS) {
      expect(tag.id).toMatch(/^[a-z]+(-[a-z]+)*$/)
      expect(tag.label.length).toBeGreaterThan(0)
    }
  })

  it('donne un libellé à chaque identifiant', () => {
    for (const tag of AFFINITY_TAGS) {
      expect(labelOf(tag.id)).toBe(tag.label)
    }
  })

  /*
   * Ce test garde une decision produit, pas une propriete du code : la detresse
   * aigue, les violences subies et les donnees sensibles (art. 394) ne sont pas des
   * rayons qu'on parcourt. Le jour ou quelqu'un ajoute `suicide` a la liste en
   * croyant bien faire, c'est ici que ca s'arrete, et le motif est ecrit en tete du
   * module.
   */
  it('n’ouvre aucun rayon sur la détresse aiguë ou les données sensibles', () => {
    const interdits = /suicid|mourir|mort|violence|viol|abus|vih|sida|maladie|religion|sexuel/
    for (const tag of AFFINITY_TAGS) {
      expect(`${tag.id} ${tag.label.toLowerCase()}`).not.toMatch(interdits)
    }
  })
})

describe('la selection recue du client', () => {
  it('accepte une sélection valide en conservant l’ordre choisi', () => {
    expect(parseAffinityTags(['fatigue', 'isolement'])).toEqual({
      ok: true,
      tags: ['fatigue', 'isolement'],
    })
  })

  it('refuse un tag que la liste ne contient pas', () => {
    expect(parseAffinityTags(['isolement', 'licencie-a-porto-novo'])).toEqual({
      ok: false,
      error: 'tag-inconnu',
    })
  })

  it('refuse un doublon plutôt que de le retirer en silence', () => {
    expect(parseAffinityTags(['honte', 'honte'])).toEqual({ ok: false, error: 'tags-en-double' })
  })

  it('refuse une sélection trop large', () => {
    const trop = AFFINITY_TAGS.slice(0, MAX_TAGS_PER_ENTRY + 1).map((tag) => tag.id)
    expect(parseAffinityTags(trop)).toEqual({ ok: false, error: 'tags-trop-nombreux' })
  })

  it('refuse une entrée sans aucun tag, qui n’apparaîtrait dans aucun filtre', () => {
    expect(parseAffinityTags([])).toEqual({ ok: false, error: 'tags-absents' })
    expect(parseAffinityTags(undefined)).toEqual({ ok: false, error: 'tags-absents' })
    expect(parseAffinityTags('isolement')).toEqual({ ok: false, error: 'tags-absents' })
  })

  it('ne reconnaît pas une casse ou un espacement approximatif', () => {
    expect(isAffinityTag('Isolement')).toBe(false)
    expect(isAffinityTag(' isolement')).toBe(false)
    expect(isAffinityTag('charge_mentale')).toBe(false)
  })
})
