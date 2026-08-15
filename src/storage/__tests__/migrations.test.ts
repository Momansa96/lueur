import { describe, expect, it } from 'vitest'
import { openDatabase, fromRequest, fromTransaction } from '../database'
import { MIGRATIONS, SCHEMA_VERSION, migrationsToApply, type Migration } from '../migrations'

/*
 * Ce que ces tests protegent : la capacite a changer le schema local sans perdre les
 * donnees deja ecrites sur l'appareil des utilisateurs. Il n'existe ni copie serveur
 * du journal (D-001), ni moyen de corriger une migration ratee a distance.
 *
 * Les migrations reelles n'en comptent qu'une a ce stade. Les tests s'appuient donc
 * sur des migrations de test injectees, ce qui permet d'eprouver le mecanisme lui-meme
 * plutot que le contenu de la v1 - c'est le mecanisme qui doit tenir au jalon 1,
 * quand la v2 arrivera sur des bases deja installees.
 */

const NOTES_STORE = 'notes'
const CREATED_AT_INDEX = 'byCreatedAt'

type Note = { id: string; text: string; createdAt?: string }

const createNotesStore: Migration = {
  version: 1,
  label: 'notes de test',
  apply: (database) => {
    database.createObjectStore(NOTES_STORE, { keyPath: 'id' })
  },
}

/** Migration realiste : elle ajoute un index *et* remplit le champ sur l'existant. */
const addCreatedAtIndex: Migration = {
  version: 2,
  label: 'index de date sur les notes',
  apply: (_database, transaction) => {
    const store = transaction.objectStore(NOTES_STORE)
    store.createIndex(CREATED_AT_INDEX, 'createdAt')

    // Une colonne ajoutee est vide sur l'existant. Sans cette reprise, les notes
    // ecrites en v1 sortiraient de tout parcours par index : elles seraient toujours
    // en base, et invisibles - la pire des deux pertes, parce qu'elle est silencieuse.
    store.openCursor().onsuccess = (event) => {
      const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result
      if (cursor === null) return
      const note = cursor.value as Note
      if (note.createdAt === undefined) {
        cursor.update({ ...note, createdAt: '1970-01-01T00:00:00.000Z' } satisfies Note)
      }
      cursor.continue()
    }
  },
}

/** Migration vide : sert a prouver que le test ci-dessous peut echouer. */
const emptyMigration: Migration = {
  version: 2,
  label: 'migration vide',
  apply: () => {},
}

async function writeNote(databaseName: string, note: Note): Promise<void> {
  const database = await openDatabase({ name: databaseName, migrations: [createNotesStore] })
  const transaction = database.transaction(NOTES_STORE, 'readwrite')
  transaction.objectStore(NOTES_STORE).put(note)
  await fromTransaction(transaction)
  database.close()
}

async function readNotesByIndex(databaseName: string, migrations: Migration[]): Promise<Note[]> {
  const database = await openDatabase({ name: databaseName, migrations })
  try {
    const transaction = database.transaction(NOTES_STORE, 'readonly')
    const index = transaction.objectStore(NOTES_STORE).index(CREATED_AT_INDEX)
    return await fromRequest<Note[]>(index.getAll())
  } finally {
    database.close()
  }
}

describe('migrationsToApply', () => {
  it("rejoue toute la suite sur une base neuve, pour qu'un appareil neuf et un appareil migre aboutissent au meme schema", () => {
    const applied = migrationsToApply(0, 2, [createNotesStore, addCreatedAtIndex])
    expect(applied.map((migration) => migration.version)).toEqual([1, 2])
  })

  it('ne rejoue jamais une migration deja appliquee', () => {
    const applied = migrationsToApply(1, 2, [createNotesStore, addCreatedAtIndex])
    expect(applied.map((migration) => migration.version)).toEqual([2])
  })

  it('applique les migrations dans l ordre des versions, quel que soit l ordre de declaration', () => {
    const applied = migrationsToApply(0, 2, [addCreatedAtIndex, createNotesStore])
    expect(applied.map((migration) => migration.version)).toEqual([1, 2])
  })
})

describe('migration d une base locale existante', () => {
  it('laisse lisibles les donnees ecrites par la version precedente', async () => {
    const databaseName = `test-migration-${crypto.randomUUID()}`
    await writeNote(databaseName, { id: 'note-v1', text: 'ecrite avant la migration' })

    const notes = await readNotesByIndex(databaseName, [createNotesStore, addCreatedAtIndex])

    expect(notes).toHaveLength(1)
    expect(notes[0]?.text).toBe('ecrite avant la migration')
    expect(notes[0]?.createdAt).toBe('1970-01-01T00:00:00.000Z')
  })

  it("echoue si la migration est vide - c'est ce qui donne sa valeur au test precedent", async () => {
    const databaseName = `test-migration-vide-${crypto.randomUUID()}`
    await writeNote(databaseName, { id: 'note-v1', text: 'ecrite avant la migration' })

    // Sans le corps de la migration, l'index n'existe pas : le meme scenario doit
    // tomber. Un test qui passerait aussi avec une migration vide ne prouverait rien.
    await expect(
      readNotesByIndex(databaseName, [createNotesStore, emptyMigration])
    ).rejects.toThrow()
  })

  it("remonte l'echec d'une migration au lieu de demarrer sur un schema incomplet", async () => {
    const databaseName = `test-migration-echec-${crypto.randomUUID()}`
    const failing: Migration = {
      version: 1,
      label: 'migration fautive',
      apply: () => {
        throw new Error('schema impossible a construire')
      },
    }

    await expect(openDatabase({ name: databaseName, migrations: [failing] })).rejects.toThrow(
      /LUEUR_MIGRATION_ECHEC v1/
    )
  })
})

describe('schema reel', () => {
  it('expose comme version cible la plus haute migration declaree', () => {
    const highest = MIGRATIONS.reduce(
      (accumulator, migration) => Math.max(accumulator, migration.version),
      0
    )
    expect(SCHEMA_VERSION).toBe(highest)
  })

  it('ne declare jamais deux fois la meme version', () => {
    const versions = MIGRATIONS.map((migration) => migration.version)
    expect(new Set(versions).size).toBe(versions.length)
  })
})
