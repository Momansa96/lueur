import { describe, expect, it } from 'vitest'
import { openDatabase, fromRequest, fromTransaction } from '../database'
import { MIGRATIONS, PREFERENCES_STORE, MOOD_STORE, JOURNAL_STORE } from '../migrations'
import { readPreference } from '../preferences'
import { readSettings, writeSettings, DEFAULT_SETTINGS } from '../settings'
import { saveCheckin } from '../mood'
import { saveEntry } from '../journal'

/*
 * Migration reelle v1 -> v2, sur une base ecrite par la version precedente.
 *
 * C'est le premier changement de schema du produit, et il s'executera sur les
 * telephones ou le jalon 0 a deja tourne. Il n'existe aucune copie serveur de ces
 * donnees (D-001) : ce qui se perd ici se perd definitivement.
 */

const V1_ONLY = MIGRATIONS.filter((migration) => migration.version === 1)

async function installV1(name: string, key: string, value: unknown): Promise<void> {
  const database = await openDatabase({ name, migrations: V1_ONLY })
  expect(database.version).toBe(1)
  const transaction = database.transaction(PREFERENCES_STORE, 'readwrite')
  transaction.objectStore(PREFERENCES_STORE).put({ key, value })
  await fromTransaction(transaction)
  database.close()
}

describe('montee de la v1 vers la v2', () => {
  it('laisse lisibles les preferences ecrites en v1', async () => {
    const name = `test-upgrade-${crypto.randomUUID()}`
    await installV1(name, 'last-opened', '2026-08-15T21:30:00.000Z')

    // Ouverture avec les migrations reelles : la v2 s'applique par-dessus l'existant.
    expect(await readPreference<string>('last-opened', { name })).toBe('2026-08-15T21:30:00.000Z')
  })

  it('cree les magasins du jalon 1 sans toucher a celui de la v1', async () => {
    const name = `test-upgrade-${crypto.randomUUID()}`
    await installV1(name, 'last-opened', 'valeur v1')

    const database = await openDatabase({ name })
    try {
      expect(database.version).toBe(2)
      expect([...database.objectStoreNames].sort()).toEqual(
        [JOURNAL_STORE, MOOD_STORE, PREFERENCES_STORE].sort()
      )

      const transaction = database.transaction(PREFERENCES_STORE, 'readonly')
      const record = await fromRequest<{ value: unknown } | undefined>(
        transaction.objectStore(PREFERENCES_STORE).get('last-opened')
      )
      expect(record?.value).toBe('valeur v1')
    } finally {
      database.close()
    }
  })

  it('accepte les ecritures du jalon 1 sur une base venue de la v1', async () => {
    // Migrer sans casser la lecture ne suffit pas : il faut que les nouveaux
    // chemins d'ecriture fonctionnent sur une base migree, et pas seulement sur une
    // base creee de zero.
    const name = `test-upgrade-${crypto.randomUUID()}`
    await installV1(name, 'last-opened', 'valeur v1')

    await saveCheckin(4, new Date('2026-08-15T12:00:00.000Z'), {
      name,
      timeZone: 'Africa/Porto-Novo',
    })
    await saveEntry({ prompt: 'p', text: 'apres migration' }, undefined, { name })

    expect(await readPreference<string>('last-opened', { name })).toBe('valeur v1')
  })

  it('rend les reglages par defaut sur une base v1 qui n en contient pas', async () => {
    const name = `test-upgrade-${crypto.randomUUID()}`
    await installV1(name, 'last-opened', 'valeur v1')

    expect(await readSettings({ name })).toEqual(DEFAULT_SETTINGS)
  })
})

describe('reglages ecrits par une version anterieure', () => {
  it('complete par les defauts une cle absente au lieu de rendre l objet invalide', async () => {
    const name = `test-settings-${crypto.randomUUID()}`

    // Simule un reglage ecrit avant l'ajout du champ `days` : une liste blanche de
    // champs recopies a la main perdrait silencieusement le reste.
    const partial = { onboarded: true, reminder: { enabled: true, hour: 7 } }
    const database = await openDatabase({ name })
    const transaction = database.transaction(PREFERENCES_STORE, 'readwrite')
    transaction.objectStore(PREFERENCES_STORE).put({ key: 'settings', value: partial })
    await fromTransaction(transaction)
    database.close()

    const settings = await readSettings({ name })
    expect(settings.onboarded).toBe(true)
    expect(settings.reminder.hour).toBe(7)
    expect(settings.reminder.days).toEqual(DEFAULT_SETTINGS.reminder.days)
  })

  it('relit ce qui vient d etre ecrit', async () => {
    const name = `test-settings-${crypto.randomUUID()}`
    const next = {
      onboarded: true,
      reminder: { enabled: true, hour: 21, days: [1, 3, 5] as const },
    }

    await writeSettings({ ...next, reminder: { ...next.reminder, days: [1, 3, 5] } }, { name })

    const settings = await readSettings({ name })
    expect(settings.reminder.days).toEqual([1, 3, 5])
    expect(settings.onboarded).toBe(true)
  })
})
