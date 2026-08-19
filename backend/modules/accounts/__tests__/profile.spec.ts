/**
 * Les valeurs de profil, et la seule chose qui les fait entrer en base.
 *
 * Ce test tourne sans Postgres : la reconnaissance d'une valeur n'a besoin de
 * rien. Ce qu'il protege n'est pas le `find` mais le contrat persiste - une
 * valeur renommee ici casserait des lignes deja ecrites, et la contrainte de la
 * migration v2 refuserait les nouvelles.
 */

import { describe, expect, it } from 'vitest'
import { DEFAULT_PROFILE, PROFILE_TYPES, parseProfileType } from '../profile.js'

describe('valeurs de profil', () => {
  it('sont exactement celles ecrites dans la migration v2', () => {
    // Si cette liste change, la migration qui contraint la colonne doit changer
    // avec elle - et une migration livree ne se modifie pas, il en faut une
    // nouvelle. Le test est la pour que la question se pose.
    expect([...PROFILE_TYPES]).toEqual(['partage', 'oreille'])
  })

  it('prennent « partage » par defaut, celui qui n ouvre rien', () => {
    expect(DEFAULT_PROFILE).toBe('partage')
  })
})

describe('reconnaissance d une valeur', () => {
  it.each(PROFILE_TYPES)('accepte %s', (profile) => {
    expect(parseProfileType(profile)).toBe(profile)
  })

  it.each([
    ['valeur inventee', 'moderateur'],
    ['casse differente', 'Oreille'],
    ['espaces autour', ' partage '],
    ['chaine vide', ''],
    ['absent', undefined],
    ['nul', null],
    ['nombre', 1],
    ['objet', { profil: 'oreille' }],
  ])('refuse %s', (_cas, saisie) => {
    expect(parseProfileType(saisie)).toBeNull()
  })
})
