/**
 * Le rendu de la page, sans base.
 *
 * Le test qui compte est celui de l'echappement. La page de moderation est le
 * seul endroit du produit ou du texte ecrit par quelqu'un est rendu en HTML, et
 * la session qui la consulte est celle qui peut tout : un oubli d'echappement y
 * donne l'execution de script a n'importe quel compte.
 */

import { describe, expect, it } from 'vitest'
import { escapeHtml, renderQueue } from '../moderation.view'
import type { QueueItem } from '../moderation.service'

const now = new Date('2026-08-19T12:00:00.000Z')

const item = (surcharge: Partial<QueueItem> = {}): QueueItem => ({
  origin: 'crise',
  id: '1',
  targetKind: 'entree',
  targetId: '11111111-1111-1111-1111-111111111111',
  reason: 'intention-explicite',
  openedAt: new Date(now.getTime() - 3_600_000),
  body: 'texte',
  status: 'en_revue',
  ...surcharge,
})

describe('echappement', () => {
  it('neutralise les caracteres qui ouvrent une balise', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    )
  })

  it('n injecte pas le contenu d une entree dans la page', () => {
    const page = renderQueue([item({ body: '<img src=x onerror=alert(1)>' })], now)
    expect(page).not.toContain('<img src=x')
    expect(page).toContain('&lt;img src=x onerror=alert(1)&gt;')
  })

  it('echappe aussi le motif, qui vient d une liste mais transite par la base', () => {
    const page = renderQueue([item({ reason: '<b>x</b>' })], now)
    expect(page).not.toContain('<b>x</b>')
  })
})

describe('page', () => {
  it('dit qu il n y a rien plutot que d afficher une page vide', () => {
    expect(renderQueue([], now)).toContain('Rien à relire')
  })

  it('affiche le bandeau de saturation quand le seuil est franchi', () => {
    const vieux = item({ openedAt: new Date(now.getTime() - 48 * 3_600_000) })
    expect(renderQueue([vieux], now)).toContain('File saturée')
    expect(renderQueue([item()], now)).not.toContain('File saturée')
  })

  it('garde la ligne dont la cible a ete purgee, en le disant', () => {
    const page = renderQueue([item({ body: null, status: null })], now)
    expect(page).toContain('Contenu absent')
    // Rien a masquer ni a publier : la cible n'existe plus.
    expect(page).not.toContain('/masquer')
  })

  it('demande aux moteurs de ne pas indexer', () => {
    expect(renderQueue([], now)).toContain('noindex')
  })
})
