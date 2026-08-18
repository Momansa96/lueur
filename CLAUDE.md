# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## État du dépôt

**Jalon 0 posé** (15 août 2026) : Vite + React + TypeScript, PWA installable, couche
IndexedDB avec migrations, CI GitHub Actions à quatre jobs. Aucune fonctionnalité produit
n'est encore implémentée — `src/App.tsx` est un écran de vérification du socle, destiné à
disparaître au jalon 1.

Projet personnel, dépôt GitHub privé `Momansa96/lueur`. Branches : `main` = production,
`develop` = intégration. Le travail part de `develop` et y retourne.

## Hiérarchie des documents

Quatre documents dans `docs/`, et un cinquième **absent du dépôt** :

| Document | Rôle |
|---|---|
| `DECISIONS.md` | Journal des décisions structurantes. **Prime sur tout le reste.** |
| `REVUE_CAHIER_DES_CHARGES.md` | Revue critique du cahier des charges, avec les vérifications documentaires du 15 août 2026 |
| `PLAN_DE_DEVELOPPEMENT.md` | Découpage en jalons 0 à 6, socle technique, mécanisme `PROVISOIRE_` |
| `ACTIONS_MANUELLES.md` | A-001 à A-013 : ce qui ne se code pas (démarches, contenus, arbitrages) |

Le **cahier des charges v1.0** n'est pas versionné ici. Les renvois de la forme « §7.5 »
dans les documents pointent vers lui : ils ne sont donc pas vérifiables depuis le dépôt.
En cas de divergence, l'ordre de priorité est `DECISIONS.md` > revue > cahier des charges.

## Ce que fait le produit

PWA de soutien psychologique pair-à-pair, ciblant le Bénin. Trois briques : un check-in
d'humeur quotidien, un journal guidé privé, et un « cercle » où l'on peut partager
explicitement une entrée et recevoir des réponses de soutien d'« Oreilles ». Public
vulnérable, sans revendication thérapeutique.

## Architecture visée

```
docs/        documents durables
scripts/     outillage local (provisoire.sh, generate-icons.mjs)
src/         PWA — React + Vite + TypeScript          [en place]
shared/      code partagé front/back : filtrage de contenu, types  [jalon 3]
backend/     Node.js + Express + TypeScript, modules par domaine    [jalon 2]
```

**Deux cibles TypeScript à ce stade**, pas les trois annoncées au plan : `tsconfig.app.json`
(`src/`) et `tsconfig.node.json` (config Vite et `scripts/`), assemblées par
`tsconfig.json` en mode solution. `shared/` et `backend/` reçoivent leur cible avec leur
premier module réellement utilisé — une cible pointant sur un dossier vide ne compile pas,
et un module importé nulle part n'existe pas.

**TypeScript est épinglé en 6.0.3**, pas en 7.x : aucune version publiée de
`typescript-eslint` n'accepte TypeScript 7 (peer `<6.1.0`), le job `lint` serait donc
impossible. À relever quand l'écosystème suivra.

| Sujet | Choix |
|---|---|
| Stockage local | IndexedDB, encapsulé dans `src/storage/` — jamais d'accès direct depuis un écran |
| Base serveur | Postgres. Emplacement non tranché (A-009), l'arbitrage penche vers le VPS existant plutôt que Neon |
| Session | Jeton opaque en cookie `httpOnly` + `SameSite=Strict`, révocable |
| Tests | Vitest côté app (`__tests__/<sujet>.test.ts`), Jest ou Vitest côté backend (`<sujet>.spec.ts`) |

### D-001 — la décision qui structure tout le code

**Le journal et l'humeur ne quittent jamais l'appareil.** IndexedDB est la source de
vérité ; seul le contenu explicitement partagé au cercle transite par le serveur.

Conséquences à ne jamais perdre de vue en écrivant du code :

- `mood_entries` et les entrées privées **n'existent pas côté Postgres**. Le modèle de
  données du §6 du cahier des charges est caduc sur ce point.
- Le code de récupération rend le compte et l'historique du cercle, **pas le journal**.
- Le tableau de bord d'humeur est purement local ; aucune agrégation serveur n'est possible.
- Le partage vers le cercle est une **copie explicite** du local vers le serveur, pas une
  synchronisation. Le local reste la source.

### Le piège iOS, à traiter dès la première ligne de code

WebKit supprime la totalité du stockage inscriptible par script après **sept jours sans
interaction avec le site**. Les web apps ajoutées à l'écran d'accueil en sont exemptées.
Ne pas ouvrir l'app pendant une mauvaise semaine est le cas nominal du public visé, et iOS
pèse 18,95 % des mobiles au Bénin : sans installation, le journal entier disparaît.

Donc : détection de `display-mode: standalone` exposée par un hook, bandeau persistant tant
que l'app n'est pas installée sur iOS, `navigator.storage.persist()` demandé là où il est
honoré. C'est une condition de survie des données, pas un confort d'onboarding.

### La couche `src/storage/`

Aucun écran n'ouvre IndexedDB directement — tout passe par `src/storage/`. Trois règles
qui ne se devinent pas en lisant le code :

- **Une migration livrée ne se modifie plus.** On en ajoute une nouvelle. Une migration
  éditée après coup ne se rejoue pas sur les appareils qui l'ont déjà passée : ils
  resteraient sur l'ancien schéma, sans aucun moyen de correction à distance.
- **`openDatabase` accepte des migrations injectées** (`{ name, migrations }`). C'est ce
  qui permet aux tests d'éprouver le mécanisme de migration lui-même plutôt que le contenu
  de la v1 — voir `src/storage/__tests__/migrations.test.ts`, qui contient un test dont le
  rôle explicite est de tomber si la migration testée est vide.
- **On attend la transaction, pas la requête.** `fromTransaction` et non `fromRequest`
  pour toute écriture : une requête peut réussir dans une transaction ensuite annulée, et
  confirmer à l'utilisateur sur la foi de la requête afficherait un succès pour une donnée
  jamais écrite.

La v1 ne contient volontairement que le magasin `preferences`. Le check-in d'humeur et le
journal arrivent au jalon 1 en v2, ce qui fait exercer le chemin de migration pour de vrai,
tôt, sur des bases déjà installées.

### Le mécanisme `PROVISOIRE_`

Chaque dépendance à une action humaine (`docs/ACTIONS_MANUELLES.md`) est codée avec une
valeur provisoire surmontée d'un marqueur greppable :

```ts
// PROVISOIRE_RESSOURCE_AIDE — voir ACTIONS_MANUELLES A-002.
// Aucun numéro n'a été validé. Ne doit jamais partir en production en l'état.
export const RESSOURCES_AIDE = [{ nom: 'A DEFINIR', numero: null, horaires: null }]
```

`scripts/provisoire.sh` inspecte `src/`, `backend/` et `shared/` (celles qui existent) : il
**liste et passe** par défaut, il **échoue** quand `STRICT=1`. La CI positionne `STRICT=1`
sur `main` uniquement. Le job existe depuis le jalon 0, avant le premier marqueur — c'est
la condition pour qu'il serve à quelque chose.

Marqueurs prévus : `PROVISOIRE_RESSOURCE_AIDE`, `PROVISOIRE_PROMPTS_JOURNAL`,
`PROVISOIRE_MOTS_CLES_RISQUE`, `PROVISOIRE_TAGS`, `PROVISOIRE_TEXTES_LEGAUX`,
`PROVISOIRE_CONFIG_BASE`, `PROVISOIRE_DOMAINE`.

Quand une action manuelle aboutit : mettre à jour sa ligne « Fait le » dans
`ACTIONS_MANUELLES.md` et retirer le marqueur **dans le même commit**.

## Commandes

```sh
npm run dev            # serveur de développement Vite
npm run build          # tsc -b puis build de production
npm run preview        # sert le build (nécessaire pour tester le service worker et l'install PWA)

npm run lint           # ESLint puis Prettier --check
npm run lint:fix       # corrige les deux
npm run types          # tsc -b --force sur toutes les cibles

npm test               # suite complète, une fois
npm run test:watch     # mode veille
npx vitest run src/storage/__tests__/migrations.test.ts   # un seul fichier
npx vitest run -t "laisse lisibles"                        # un seul test, par son nom

npm run provisoire     # inventaire des marqueurs PROVISOIRE_
STRICT=1 npm run provisoire   # mode bloquant, tel qu'il tourne sur main

node scripts/generate-icons.mjs   # régénère les icônes PWA après un changement de couleur
```

Les quatre mêmes jobs tournent en CI (`.github/workflows/ci.yml`) sur chaque push vers
`main`/`develop` et sur chaque pull request : `lint`, `types`, `tests`, `provisoire`.

Le service worker ne s'enregistre qu'en build de production (`import.meta.env.PROD`) : le
tester exige `npm run build && npm run preview`, jamais `npm run dev`.

## Ordre des jalons, et pourquoi cet ordre

`PLAN_DE_DEVELOPPEMENT.md` fait foi. Deux inversions par rapport au cahier des charges,
qu'il ne faut pas « corriger » par mégarde :

- **La sécurité (J3) précède le partage (J4).** Filtrage, garde-fou de crise et outil de
  modération existent avant qu'une ligne puisse être publiée. Un test utilisateur entre les
  deux exposerait des personnes vulnérables sans filet.
- **Le J1 est livrable seul** : application locale complète, sans compte ni serveur. C'est
  le repli du projet et ce qui permet un vrai retour utilisateur à coût juridique nul.

J0 fondations · J1 cœur local · J2 compte anonyme + backend · J3 sécurité du contenu ·
J4 cercle · J5 rappels · J6 pré-lancement.

## Règles de conception non négociables

Chacune vient d'un scénario d'échec documenté dans la revue ou les décisions. Les modifier
demande de rouvrir la décision, pas d'écrire du code.

- **Le garde-fou de crise affiche la ressource d'aide immédiatement à l'écran**,
  indépendamment du sort de la publication. Une entrée à risque n'est pas publiée mais
  bascule dans le journal privé, avec un message qui ne se lit pas comme un rejet.
- **Ne jamais afficher le 117** : c'est la Police Républicaine, malgré ce qu'en disent les
  annuaires internationaux de lignes d'aide. Aucun numéro n'entre dans l'app avant d'avoir
  été réellement composé, de jour comme de nuit (A-003).
- **Le filtrage de contenu vit dans `shared/`, une seule implémentation, deux appels** :
  le client pour le retour immédiat, le serveur comme autorité. Le serveur ne fait jamais
  confiance au verdict du client. Le module est documenté pour ce qu'il est — un
  ralentisseur, pas une barrière.
- **Toute logique de « jour » se calcule dans le fuseau de l'appareil ou de l'utilisateur**,
  jamais en UTC : unicité du check-in quotidien, quotas de partage, rappels.
- **Le quota de réponses se pose par entrée reçue (2 ou 3), pas par Oreille émettrice.**
  Brider les Oreilles réduit l'offre là où elle manque déjà. Le cercle vide est le risque
  produit numéro un.
- **Code de récupération : au moins 60 bits d'entropie**, 5 à 6 mots d'une liste de 2048,
  au format `lueur-<préfixe public indexé>-<mots secrets hachés>`. Le message d'échec de
  récupération est identique quelle que soit la cause, corps **et** temps de réponse.
- **Tableau de bord d'humeur : points bruts**, sans courbe de tendance ni moyenne, et pas
  de vue 30 jours par défaut. Une courbe est une interprétation.
- **Pas de scroll infini** dans le cercle : pagination explicite, volumes courts.
- **La purge à 90 jours ne touche que le contenu partagé**, jamais le local, jamais un
  compte.
- **Aucun délai de traitement des signalements n'est annoncé** dans les textes légaux.
- **Aucun émoji, aucun dégradé linéaire, aucune revendication thérapeutique, aucune
  formulation culpabilisante** (streaks et rappels compris). Chaque chaîne visible passe
  par le contrôle de ton d'A-013.

## Contexte réglementaire

Loi n° 2017-20 (Code du numérique béninois), Livre 5, sous contrôle de l'**APDP**.
L'article 394 classe les données de santé en données sensibles, soumises à **autorisation
préalable**, avec 45 jours d'instruction annoncés sur dossier complet.

D-001 sort du périmètre serveur l'essentiel de ces données. La démarche APDP (A-001) ne
bloque **ni le développement, ni le test en groupe fermé** — elle bloque l'ouverture
publique.

## Conventions d'écriture

**Projet personnel, pas un projet Sprintalys.** Les conventions Sprintalys importées par le
`CLAUDE.md` global ne s'appliquent pas ici : ni GitLab, ni tickets, ni jalons d'outil, ni
consultation d'un agent avant de décider. **Pas d'issues GitHub** : une PR ne référence
rien, `Closes #N` n'a pas lieu d'être. Le suivi tient dans `docs/` et dans l'historique
git. Ne pas rajouter de cérémonie.

- **Identifiants de code en anglais** (`readPreference`, `useDisplayMode`, `SCHEMA_VERSION`),
  **tout le reste en français** : commentaires, commits, documents. Les valeurs
  d'énumération métier restent en français quand elles viennent des documents
  (`en_revue`, `publie`, `bloque`).
- **Fichiers** : composants et écrans en `PascalCase`, le reste en `kebab-case`. Tests dans
  `__tests__/<sujet>.test.ts`.
- **Commits en français, le pourquoi avant le quoi.** Le diff dit déjà ce qui change.
- **Branches** : `feat/`, `fix/`, `chore/`, `docs/`, nommées en français et explicites —
  `feat/check-in-humeur-fuseau-local`, pas `fix/bug-2`.
- **Jamais de merge sans accord explicite** nommant la pull request concernée. Un accord
  vaut pour une PR, jamais pour une série.
- **Pas de version dans un nom de fichier** — pas de `ScreenV2`. On remplace, on ne
  juxtapose pas.
- Les commentaires expliquent **pourquoi**. Un commentaire faux est pire que pas de
  commentaire : quand le comportement change, le commentaire change dans le même commit.
- **Une procédure non triviale qui réussit se consigne immédiatement** dans `docs/`.
- Les commentaires du code écrits au jalon 0 sont **non accentués**, par simple cohérence
  avec l'existant. Les documents de `docs/` et les chaînes affichées à l'utilisateur, elles,
  sont accentuées normalement.
