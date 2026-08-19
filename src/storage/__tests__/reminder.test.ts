import { describe, expect, it } from 'vitest'
import { readReminderDismissal, writeReminderDismissal } from '../reminder'
import { writePreference } from '../preferences'

/*
 * Ce que garde la memoire du rappel, et ce qu'elle refuse de croire.
 *
 * Le cas qui compte est la valeur illisible : une preference corrompue acceptee
 * telle quelle pourrait valoir « ecarte » pour un jour qui n'existe pas, et
 * supprimer le rappel indefiniment. On prefere le represente.
 */

describe('memoire du rappel', () => {
  it('relit le jour ou le rappel a ete ecarte, apres reouverture', async () => {
    const name = `test-reminder-${crypto.randomUUID()}`

    expect(await readReminderDismissal({ name })).toBeNull()

    await writeReminderDismissal('2026-08-19', { name })
    expect(await readReminderDismissal({ name })).toBe('2026-08-19')
  })

  it('ne garde qu un jour, pas un historique des absences', async () => {
    const name = `test-reminder-${crypto.randomUUID()}`

    await writeReminderDismissal('2026-08-18', { name })
    await writeReminderDismissal('2026-08-19', { name })

    expect(await readReminderDismissal({ name })).toBe('2026-08-19')
  })

  it.each([
    ['une chaine qui n est pas un jour', 'hier'],
    ['un nombre', 20260819],
    ['un objet', { day: '2026-08-19' }],
  ])('traite %s comme « jamais ecarte »', async (_cas, valeur) => {
    const name = `test-reminder-${crypto.randomUUID()}`
    await writePreference('reminder.dismissedDay', valeur, { name })

    expect(await readReminderDismissal({ name })).toBeNull()
  })
})
