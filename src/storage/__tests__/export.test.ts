import { describe, expect, it } from 'vitest'
import { buildExport, serializeExport, exportFileName } from '../export'
import { saveEntry } from '../journal'
import { saveCheckin } from '../mood'
import { writeSettings, DEFAULT_SETTINGS } from '../settings'

const COTONOU = 'Africa/Porto-Novo'

function freshDatabase() {
  return { name: `test-export-${crypto.randomUUID()}`, timeZone: COTONOU }
}

describe('export des donnees locales', () => {
  it('contient toutes les entrees, y compris la plus ancienne', async () => {
    // C'est le point du plan de developpement : un export partiel serait pire
    // qu'aucun export, puisqu'il donnerait la certitude trompeuse d'avoir tout sauve.
    const options = freshDatabase()
    const oldest = new Date('2024-01-01T08:00:00.000Z')

    await saveEntry({ prompt: 'p', text: 'la toute premiere' }, oldest, options)
    for (let index = 0; index < 30; index += 1) {
      await saveEntry(
        { prompt: 'p', text: `entree ${index}` },
        new Date(Date.UTC(2026, 7, 1, index)),
        options
      )
    }

    const payload = await buildExport(new Date('2026-08-15T12:00:00.000Z'), options)

    expect(payload.journalEntries).toHaveLength(31)
    expect(payload.journalEntries.map((entry) => entry.text)).toContain('la toute premiere')
  })

  it('contient tous les check-ins d humeur', async () => {
    const options = freshDatabase()
    await saveCheckin(1, new Date('2026-08-10T12:00:00.000Z'), options)
    await saveCheckin(5, new Date('2026-08-15T12:00:00.000Z'), options)

    const payload = await buildExport(new Date('2026-08-15T18:00:00.000Z'), options)

    expect(payload.moodCheckins).toHaveLength(2)
    expect(payload.moodCheckins.map((checkin) => checkin.day)).toEqual(['2026-08-10', '2026-08-15'])
  })

  it('conserve le fuseau, sans lequel les jours locaux sont ininterpretables', async () => {
    const options = freshDatabase()
    await saveCheckin(3, new Date('2026-08-15T23:10:00.000Z'), options)

    const payload = await buildExport(new Date('2026-08-16T09:00:00.000Z'), options)

    expect(payload.timeZone).toBe(COTONOU)
    expect(payload.moodCheckins[0]?.day).toBe('2026-08-16')
  })

  it('embarque les reglages et un numero de format', async () => {
    const options = freshDatabase()
    await writeSettings(
      { ...DEFAULT_SETTINGS, reminder: { enabled: true, hour: 21, days: [1, 3] } },
      options
    )

    const payload = await buildExport(new Date('2026-08-15T12:00:00.000Z'), options)

    expect(payload.formatVersion).toBe(1)
    expect(payload.settings.reminder.hour).toBe(21)
  })

  it('produit un JSON relisible et un nom de fichier date', async () => {
    const options = freshDatabase()
    await saveEntry({ prompt: 'p', text: 'contenu' }, undefined, options)

    const payload = await buildExport(new Date('2026-08-15T12:00:00.000Z'), options)
    const serialized = serializeExport(payload)

    expect(JSON.parse(serialized)).toMatchObject({ format: 'lueur-export' })
    expect(exportFileName(payload)).toBe('lueur-2026-08-15.json')
  })

  it('reste valide sur une installation vide', async () => {
    const options = freshDatabase()
    const payload = await buildExport(new Date('2026-08-15T12:00:00.000Z'), options)

    expect(payload.journalEntries).toEqual([])
    expect(payload.moodCheckins).toEqual([])
    expect(payload.settings).toEqual(DEFAULT_SETTINGS)
  })
})
