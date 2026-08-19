/**
 * Migrations du schema IndexedDB local.
 *
 * La base locale est la source de verite du journal et de l'humeur : elles ne
 * quittent jamais l'appareil (decision D-001). Il n'existe donc aucune copie
 * serveur a partir de laquelle reconstruire, et aucune possibilite de corriger a
 * distance une migration ratee - elle s'execute sur le telephone de la personne.
 *
 * C'est pourquoi le mecanisme existe des la v1, avant d'avoir un second schema a
 * migrer : l'ajouter apres coup se paierait sur les appareils deja en service.
 *
 * Regles :
 *   - une migration ne se modifie plus une fois livree, on en ajoute une nouvelle ;
 *   - elle s'execute dans la transaction `versionchange` fournie, jamais ailleurs ;
 *   - elle laisse lisibles les donnees ecrites par les versions precedentes.
 */

export type Migration = {
  /** Version atteinte une fois cette migration appliquee. */
  readonly version: number
  /** Nom lisible, utilise dans les traces d'echec. */
  readonly label: string
  readonly apply: (database: IDBDatabase, transaction: IDBTransaction) => void
}

export const PREFERENCES_STORE = 'preferences'
export const MOOD_STORE = 'moodCheckins'
export const JOURNAL_STORE = 'journalEntries'
export const JOURNAL_CREATED_AT_INDEX = 'byCreatedAt'

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    label: 'preferences locales',
    apply: (database) => {
      if (!database.objectStoreNames.contains(PREFERENCES_STORE)) {
        database.createObjectStore(PREFERENCES_STORE, { keyPath: 'key' })
      }
    },
  },
  {
    version: 2,
    label: 'check-ins d humeur et journal prive',
    apply: (database) => {
      // La cle primaire est le jour local `AAAA-MM-JJ`. L'unicite quotidienne est
      // donc portee par le schema : un second check-in le meme jour remplace le
      // premier, il ne peut pas se dupliquer, et aucun chemin d'ecriture ne peut
      // oublier la verification puisqu'il n'y a pas de verification a faire.
      if (!database.objectStoreNames.contains(MOOD_STORE)) {
        database.createObjectStore(MOOD_STORE, { keyPath: 'day' })
      }

      if (!database.objectStoreNames.contains(JOURNAL_STORE)) {
        const journal = database.createObjectStore(JOURNAL_STORE, { keyPath: 'id' })
        // Le journal se lit toujours du plus recent au plus ancien. Sans cet index,
        // l'affichage trierait en memoire tout l'historique a chaque ouverture -
        // acceptable a dix entrees, plus du tout a deux ans d'usage quotidien sur un
        // telephone d'entree de gamme.
        journal.createIndex(JOURNAL_CREATED_AT_INDEX, 'createdAt')
      }
    },
  },
]

/** Version cible du schema : la plus haute migration connue. */
export const SCHEMA_VERSION = MIGRATIONS.reduce(
  (highest, migration) => Math.max(highest, migration.version),
  0
)

/**
 * Migrations a jouer pour passer de `fromVersion` a `toVersion`, dans l'ordre.
 *
 * `fromVersion` vaut 0 sur une base qui n'existait pas encore : une installation
 * neuve rejoue donc toute la suite, ce qui garantit qu'un appareil neuf et un
 * appareil migre aboutissent au meme schema.
 */
export function migrationsToApply(
  fromVersion: number,
  toVersion: number,
  migrations: readonly Migration[] = MIGRATIONS
): readonly Migration[] {
  return [...migrations]
    .sort((left, right) => left.version - right.version)
    .filter((migration) => migration.version > fromVersion && migration.version <= toVersion)
}
