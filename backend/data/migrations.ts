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
  {
    version: 3,
    label: 'contenu partage et signaux de crise',
    sql: `
      -- Ce que cette table ne contient PAS est aussi important que ce qu'elle
      -- contient : ni check-in d'humeur, ni entree privee (D-001). Seul ce qui a
      -- ete explicitement partage au cercle arrive ici. Le journal reste sur
      -- l'appareil, et le modele du §6 du cahier des charges est caduc sur ce
      -- point.
      create table journal_entries (
        id uuid primary key default gen_random_uuid(),
        author_id uuid not null references accounts(id) on delete cascade,
        body text not null,
        -- 'en_revue' par defaut : rien n'est visible avant d'avoir ete decide.
        -- Un defaut 'publie' rendrait toute panne du chemin de decision visible
        -- par les utilisateurs, dans le mauvais sens.
        status text not null default 'en_revue'
          check (status in ('en_revue', 'publie', 'bloque')),
        shared_at timestamptz not null default now()
      );

      -- Pas de colonne flagged_risk. La revue (§3) l'avait relevee : deux sources
      -- de verite sur le meme fait divergent le jour ou l'une des deux ecritures
      -- echoue. crisis_flags est la seule.

      -- Le flux du cercle se lit par statut et par date, en pages courtes : pas de
      -- defilement infini, donc pas de balayage de table.
      create index journal_entries_feed_idx on journal_entries (status, shared_at desc);
      create index journal_entries_author_idx on journal_entries (author_id);
      -- La purge a 90 jours ne touche que ce contenu, jamais un compte.
      create index journal_entries_purge_idx on journal_entries (shared_at);

      create table crisis_flags (
        id bigserial primary key,
        -- Vise une entree ou une reponse : c'est la correction de l'incoherence
        -- §3 de la revue, ou seule une entree pouvait etre signalee alors qu'une
        -- reponse d'Oreille peut tout autant porter un signal.
        target_kind text not null check (target_kind in ('entree', 'reponse')),
        target_id uuid not null,
        -- Volontairement sans cle etrangere. La trace doit survivre a ce qu'elle
        -- vise : la purge a 90 jours efface le contenu partage, et une cascade
        -- effacerait avec lui l'historique des signaux - c'est-a-dire la seule
        -- mesure dont dispose la moderation pour savoir si elle sature. Le prix
        -- est qu'un identifiant peut ne plus rien designer ; c'est assume.
        -- Identifiants des motifs declenches (shared/content-filter). Stables et
        -- greppables : c'est ce qui permet de voir qu'un motif crie trop, plutot
        -- que de l'apprendre par les utilisateurs.
        -- cardinality et non array_length : sur un tableau vide, array_length
        -- rend NULL, et une contrainte CHECK passe sur NULL. La contrainte
        -- n'aurait rien contraint, et le test l'a dit.
        signals text[] not null check (cardinality(signals) >= 1),
        detected_at timestamptz not null default now(),
        reviewed_at timestamptz
      );

      -- File de moderation : uniquement ce qui n'a pas ete relu. Index partiel,
      -- parce que la file est censee etre courte alors que la table grossit.
      create index crisis_flags_pending_idx
        on crisis_flags (detected_at) where reviewed_at is null;
      create index crisis_flags_target_idx on crisis_flags (target_kind, target_id);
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
