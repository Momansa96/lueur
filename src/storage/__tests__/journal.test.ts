import { describe, expect, it } from 'vitest'
import {
  JOURNAL_MAX_LENGTH,
  JournalEntryEmptyError,
  JournalEntryTooLongError,
  countEntries,
  deleteEntry,
  readEntries,
  saveEntry,
} from '../journal'
import { SHARED_BODY_MAX_LENGTH } from '../../../shared/circle'

function freshDatabase() {
  return { name: `test-journal-${crypto.randomUUID()}` }
}

describe('journal prive', () => {
  it('relit une entree ecrite, apres reouverture complete de la base', async () => {
    // Chaque appel ouvre et referme la base : cette relecture passe donc par le
    // meme chemin qu'un rechargement de page ou un redemarrage du telephone.
    const options = freshDatabase()
    await saveEntry({ prompt: 'Comment vas-tu ?', text: 'Ça a été long.' }, undefined, options)

    const entries = await readEntries(options)
    expect(entries).toHaveLength(1)
    expect(entries[0]?.text).toBe('Ça a été long.')
    expect(entries[0]?.prompt).toBe('Comment vas-tu ?')
  })

  it('rend les entrees de la plus recente a la plus ancienne', async () => {
    const options = freshDatabase()
    await saveEntry({ prompt: 'p', text: 'ancienne' }, new Date('2026-08-01T10:00:00Z'), options)
    await saveEntry({ prompt: 'p', text: 'moyenne' }, new Date('2026-08-10T10:00:00Z'), options)
    await saveEntry({ prompt: 'p', text: 'recente' }, new Date('2026-08-15T10:00:00Z'), options)

    const entries = await readEntries(options)
    expect(entries.map((entry) => entry.text)).toEqual(['recente', 'moyenne', 'ancienne'])
  })

  it('respecte une limite de lecture sans charger tout l historique', async () => {
    const options = freshDatabase()
    for (let index = 0; index < 5; index += 1) {
      await saveEntry(
        { prompt: 'p', text: `entree ${index}` },
        new Date(Date.UTC(2026, 7, index + 1)),
        options
      )
    }

    const entries = await readEntries({ ...options, limit: 2 })
    expect(entries.map((entry) => entry.text)).toEqual(['entree 4', 'entree 3'])
  })

  it('n impose aucune limite au nombre d entrees', async () => {
    const options = freshDatabase()
    for (let index = 0; index < 50; index += 1) {
      await saveEntry(
        { prompt: 'p', text: `entree ${index}` },
        new Date(Date.UTC(2026, 7, 1, index)),
        options
      )
    }
    expect(await countEntries(options)).toBe(50)
  })

  it('refuse une entree vide ou faite d espaces', async () => {
    const options = freshDatabase()
    await expect(
      saveEntry({ prompt: 'p', text: '   ' }, undefined, options)
    ).rejects.toBeInstanceOf(JournalEntryEmptyError)
    expect(await countEntries(options)).toBe(0)
  })

  it('refuse une entree trop longue au niveau du stockage, pas seulement du champ', async () => {
    // Le champ de saisie peut changer, ou etre contourne. La couche de stockage est
    // le dernier point de controle avant l'ecriture.
    const options = freshDatabase()
    const tooLong = 'a'.repeat(JOURNAL_MAX_LENGTH + 1)

    await expect(
      saveEntry({ prompt: 'p', text: tooLong }, undefined, options)
    ).rejects.toBeInstanceOf(JournalEntryTooLongError)
    expect(await countEntries(options)).toBe(0)
  })

  it('accepte une entree exactement a la limite', async () => {
    const options = freshDatabase()
    await saveEntry({ prompt: 'p', text: 'a'.repeat(JOURNAL_MAX_LENGTH) }, undefined, options)
    expect(await countEntries(options)).toBe(1)
  })

  it('supprime une entree sans toucher aux autres', async () => {
    const options = freshDatabase()
    const kept = await saveEntry({ prompt: 'p', text: 'gardee' }, undefined, options)
    const removed = await saveEntry({ prompt: 'p', text: 'supprimee' }, undefined, options)

    await deleteEntry(removed.id, options)

    const entries = await readEntries(options)
    expect(entries.map((entry) => entry.id)).toEqual([kept.id])
  })
})

/*
 * Deux limites, une seule verite. Une entree partagee est la copie d'une entree
 * locale : si le serveur acceptait moins long que ce que l'application laisse
 * ecrire, le refus arriverait apres coup, sur un texte deja compose, et il n'y
 * aurait rien a repondre a la personne.
 */
describe('la limite locale et celle du cercle', () => {
  it('laisse partager n importe quelle entree locale', () => {
    expect(JOURNAL_MAX_LENGTH).toBeLessThanOrEqual(SHARED_BODY_MAX_LENGTH)
  })
})
