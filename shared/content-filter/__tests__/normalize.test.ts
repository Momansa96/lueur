/**
 * Les trois vues du texte.
 *
 * Ce qui est teste ici n'est pas « la fonction transforme » mais « la
 * transformation rend visible ce qui etait cache ». Le cas qui compte est le
 * numero ecrit en toutes lettres : sans lui, tout le reste du filtrage des
 * coordonnees est contournable en trente secondes.
 */

import { describe, expect, it } from 'vitest'
import { condensed, plainText, spacedText } from '../normalize'

describe('plainText', () => {
  it('retire accents, ponctuation et apostrophes', () => {
    expect(plainText("J'ai plus envie d'vivre.")).toBe('j ai plus envie d vivre')
    expect(plainText('Ça m’épuise — vraiment')).toBe('ca m epuise vraiment')
  })

  it('ne colle pas les mots entre eux', () => {
    // La vue du risque ne condense pas : coller « je me tue au travail » ferait
    // apparaitre « metue » et le garde-fou se declencherait sur une expression
    // ordinaire.
    expect(plainText('je me tue au travail')).toBe('je me tue au travail')
  })
})

describe('spacedText', () => {
  it('lit la plus longue forme, pas la premiere', () => {
    // « quatre vingt dix sept » vaut 97, pas 90 puis 7.
    expect(spacedText('quatre-vingt-dix-sept')).toBe('97')
    expect(spacedText('quatre-vingt-dix')).toBe('90')
    expect(spacedText('soixante et onze')).toBe('71')
    expect(spacedText('vingt et un')).toBe('21')
  })

  it('reconstitue un numero dicte en toutes lettres', () => {
    expect(spacedText('zero un quatre-vingt-dix-sept douze trente-quatre cinquante-six')).toBe(
      '0 1 97 12 34 56'
    )
  })

  it('laisse les mots qui ne sont pas des nombres', () => {
    expect(spacedText('appelle moi ce soir')).toBe('appelle moi ce soir')
  })
})

describe('condensed', () => {
  it('recolle un numero espace', () => {
    expect(condensed('97 12 34 56')).toBe('97123456')
  })

  it('garde les points, qui appartiennent aux adresses', () => {
    // Un numero ecrit « 9.7.1.2.3.4.5.6 » n'est pas recolle ici : c'est le motif
    // du telephone qui tolere les separateurs, sur la vue `spacedText`. Effacer
    // les points a ce stade rendrait toute adresse illisible.
    expect(condensed('9.7.1.2.3.4.5.6')).toBe('9.7.1.2.3.4.5.6')
  })

  it('retablit une adresse ecrite en toutes lettres', () => {
    expect(condensed('jean point dupont arobase gmail point com')).toBe('jean.dupont@gmail.com')
  })

  it('recolle un pseudo espace lettre a lettre', () => {
    expect(condensed('m o n p s e u d o')).toBe('monpseudo')
  })
})
