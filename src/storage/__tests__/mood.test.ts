import { describe, expect, it } from 'vitest'
import { readAllCheckins, readCheckin, readCheckinsBetween, saveCheckin } from '../mood'
import { localDay } from '../../utils/local-day'

const COTONOU = 'Africa/Porto-Novo'

/** 15 aout 2026, 23 h 50 a Cotonou. En UTC, encore le 15. */
const LATE_EVENING = new Date('2026-08-15T22:50:00.000Z')
/** 16 aout 2026, 00 h 10 a Cotonou. En UTC, toujours le 15. */
const JUST_AFTER_MIDNIGHT = new Date('2026-08-15T23:10:00.000Z')

function freshDatabase() {
  return { name: `test-mood-${crypto.randomUUID()}`, timeZone: COTONOU }
}

describe('check-in d humeur', () => {
  it('compte 23 h 50 et 00 h 10 comme deux check-ins distincts', async () => {
    const options = freshDatabase()

    await saveCheckin(3, LATE_EVENING, options)
    await saveCheckin(4, JUST_AFTER_MIDNIGHT, options)

    const all = await readAllCheckins(options)
    expect(all).toHaveLength(2)
    expect(all.map((checkin) => checkin.day)).toEqual(['2026-08-15', '2026-08-16'])
  })

  it('ne duplique jamais un second check-in le meme jour : il remplace le premier', async () => {
    const options = freshDatabase()
    const morning = new Date('2026-08-15T08:00:00.000Z')
    const evening = new Date('2026-08-15T19:00:00.000Z')

    await saveCheckin(2, morning, options)
    await saveCheckin(5, evening, options)

    const all = await readAllCheckins(options)
    expect(all).toHaveLength(1)
    expect(all[0]?.level).toBe(5)
    expect(all[0]?.recordedAt).toBe(evening.toISOString())
  })

  it('relit le check-in du jour par sa cle', async () => {
    const options = freshDatabase()
    await saveCheckin(4, LATE_EVENING, options)

    const found = await readCheckin('2026-08-15', options)
    expect(found?.level).toBe(4)
    expect(await readCheckin('2026-08-14', options)).toBeUndefined()
  })

  it('borne une lecture sur une fenetre de jours, bornes incluses', async () => {
    const options = freshDatabase()
    await saveCheckin(1, new Date('2026-08-10T12:00:00.000Z'), options)
    await saveCheckin(2, new Date('2026-08-12T12:00:00.000Z'), options)
    await saveCheckin(3, new Date('2026-08-15T12:00:00.000Z'), options)

    const window = await readCheckinsBetween('2026-08-12', '2026-08-15', options)
    expect(window.map((checkin) => checkin.day)).toEqual(['2026-08-12', '2026-08-15'])
  })

  it('conserve l instant exact du check-in, distinct du jour local', async () => {
    const options = freshDatabase()
    const checkin = await saveCheckin(3, JUST_AFTER_MIDNIGHT, options)

    // Le jour est le 16 pour la personne, alors que l'instant UTC est encore le 15.
    // Les deux informations sont conservees : le jour pilote l'unicite, l'instant
    // documente l'export.
    expect(checkin.day).toBe('2026-08-16')
    expect(checkin.recordedAt).toBe('2026-08-15T23:10:00.000Z')
    expect(localDay(new Date(checkin.recordedAt), COTONOU)).toBe(checkin.day)
  })
})
