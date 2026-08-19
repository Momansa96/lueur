/**
 * Migrations du schema Postgres.
 *
 * Meme regle que pour la base locale (`src/storage/migrations.ts`) : **une
 * migration livree ne se modifie plus**, on en ajoute une nouvelle. Une migration
 * editee apres coup ne se rejoue pas sur une base qui l'a deja passee, et la
 * production resterait sur l'ancien schema sans qu'on le voie.
 *
 * Chaque migration s'execute dans sa propre transaction : elle passe entierement
 * ou pas du tout.
 */

export type Migration = {
  readonly version: number
  readonly label: string
  readonly sql: string
}

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    label: 'comptes anonymes, sessions et tentatives de recuperation',
    sql: `
      -- Aucune donnee nominative : ni nom, ni email, ni telephone. Un compte n'est
      -- qu'un identifiant et de quoi verifier un code de recuperation (D-001).
      create table accounts (
        id uuid primary key default gen_random_uuid(),
        -- Prefixe public du code, en clair et unique : c'est ce qui permet de
        -- retrouver un compte par index. Le hachage du secret interdit toute
        -- recherche, un scan de table serait la seule alternative.
        recovery_prefix text not null unique,
        recovery_hash text not null,
        created_at timestamptz not null default now()
      );

      -- Le jeton de session est stocke hache : un vidage de base ne doit pas
      -- rendre des sessions utilisables. Le cookie porte le jeton en clair, lui.
      create table sessions (
        token_hash text primary key,
        account_id uuid not null references accounts(id) on delete cascade,
        created_at timestamptz not null default now(),
        last_seen_at timestamptz not null default now()
      );

      create index sessions_account_idx on sessions (account_id);

      -- Journal des tentatives, servant la limitation progressive. Il porte le
      -- prefixe tente, jamais le code : un journal qui garde le secret essaye
      -- devient une liste de codes valides le jour ou il fuit.
      create table recovery_attempts (
        id bigserial primary key,
        prefix text not null,
        succeeded boolean not null,
        attempted_at timestamptz not null default now()
      );

      create index recovery_attempts_prefix_idx
        on recovery_attempts (prefix, attempted_at desc);
    `,
  },
  {
    version: 2,
    label: 'type de profil du compte',
    sql: `
      -- La colonne arrive sur des comptes deja crees. Sans valeur par defaut, ils
      -- resteraient a NULL et la lecture devrait deviner quoi en faire ; avec
      -- 'oreille', ils heriteraient d'un role que personne n'a demande. Le defaut
      -- est donc le profil qui n'ouvre rien.
      alter table accounts
        add column profile_type text not null default 'partage';

      -- Les valeurs sont recopiees ici plutot qu'importees de profile.ts : une
      -- migration livree ne bouge plus, alors que le code evolue. Ajouter une
      -- valeur au produit demandera donc une migration v3, et c'est voulu - c'est
      -- ce qui empeche d'ecrire en base un profil que d'anciennes instances ne
      -- sauraient pas lire.
      alter table accounts
        add constraint accounts_profile_type_check
          check (profile_type in ('partage', 'oreille'));
    `,
  },
]

export const SCHEMA_VERSION = MIGRATIONS.reduce(
  (highest, migration) => Math.max(highest, migration.version),
  0
)

export function migrationsToApply(
  applied: number,
  migrations: readonly Migration[] = MIGRATIONS
): readonly Migration[] {
  return migrations
    .filter((migration) => migration.version > applied)
    .toSorted((left, right) => left.version - right.version)
}
