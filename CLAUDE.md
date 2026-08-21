# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## État du dépôt

**La production porte tout le code applicatif de `develop`** depuis la promotion du
20 août 2026 : `main` = `a670094`. Production : <https://lueur-seven.vercel.app/>. Le
paquet servi a été vérifié identique au `npm run build` local ce jour-là — jusqu'à
l'empreinte de l'icône PWA.

Seul le SHA de `main` est consigné ici, et c'est volontaire : il ne bouge qu'à une
promotion, donc il reste vrai. Épingler celui de `develop` produirait une ligne fausse dès
le commit suivant.

**Jalons 0 à 5 livrés, jalon 6 en cours.** Ce qui suit dit ce qui tourne, pas ce qui est
prévu : le découpage est dans `PLAN_DE_DEVELOPPEMENT.md`.

### Ce qui tourne

**Socle (J0)** — Vite + React + TypeScript, PWA installable, couche IndexedDB avec
migrations (**schéma v2**), CI GitHub Actions à trois jobs. 289 tests passent, 110 sont
ignorés faute de `TEST_DATABASE_URL` (intégration Postgres).

**Cœur local (J1)** — check-in d'humeur, journal guidé, tableau de bord, export et
suppression totale. Douze écrans, treize routes dans `src/App.tsx`. **Livrable seul, sans
compte ni serveur** : c'est le repli du projet.

**Compte anonyme (J2)** — backend Express dans `backend/`, exposé en fonction Vercel par
`api/index.ts`. Comptes anonymes, code de récupération à six mots (D-003), type de profil
(D-004). Écrans `Account` et `Recovery`.

**Sécurité du contenu (J3)** — le filtrage vit dans `shared/content-filter/`, une seule
implémentation et **deux appelants réels** : `src/services/circle.ts` pour le retour
immédiat, `backend/modules/circle/circle.service.ts` comme autorité — le serveur ne fait
jamais confiance au verdict du client. Le journal privé n'est jamais inspecté (D-001).
Les deux ressources d'aide affichées ont été obtenues et composées, et sont consignées
dans `RESSOURCE_D_AIDE.md`.

**Le garde-fou tourne sur l'appareil et n'envoie rien** (D-007) : sur un signal de risque,
la ressource d'aide s'affiche et le texte ne quitte pas le téléphone — c'est ce qui la rend
visible hors ligne. Le contrôle serveur reste l'autorité pour ce qui lui parvient,
c'est-à-dire pour les applications installées dont le filtre a pris du retard.

**Cercle (J4)** — la liste fermée des tags d'affinité est arrêtée (`shared/affinity-tags.ts`,
D-006) : quinze états, un à trois par entrée, sans texte libre. `backend/modules/circle/`
porte le partage, le flux paginé et filtré par thème, les réponses de soutien, les
signalements et ce que chacun retrouve de ses propres partages. Côté application,
`ShareScreen` et `CircleScreen` (onglet **Cercle**, et la route `partages` qui ouvre le
même écran sur l'autre volet), avec `src/services/circle.ts` pour seul point de contact
réseau. L'accueil annonce les réponses reçues — **il n'appelle le serveur que si cet
appareil a déjà partagé**, et l'appel rend deux nombres, jamais les textes.

**Rappels (J5)** — rappel **dans l'application seulement**, décidé à chaque affichage de
l'accueil (`src/utils/reminder.ts`). **Web Push n'est pas implémenté** : la table
`push_subscriptions` existe depuis la v4 mais **aucun code ne la lit ni ne l'écrit**. Ne
pas la prendre pour une fonctionnalité livrée.

**Pré-lancement (J6, en cours)** — les textes légaux sont écrits et versionnés
(`src/data/legal.ts`), le consentement est recueilli à la création du compte et enregistré
avec sa version (D-008). Les **mentions légales manquent** — identité de l'éditeur et
contact — et elles doivent exister avant tout test avec de vraies personnes.

**L'outil de modération existe** : `backend/modules/moderation/`, rendu par le serveur à
`/api/moderation`, sans une ligne de JavaScript ni un octet ajouté au paquet de
l'application. L'accès tient au rôle `moderation` sur le compte — voir `DEPLOIEMENT.md`
pour le poser. La règle de saturation est écrite (D-005) et l'outil affiche l'état de la
file au regard d'elle.

La file mélange **trois** origines dans le même ordre d'ancienneté : signal de crise,
signalement, et **relecture des premières réponses d'une nouvelle Oreille** — la promesse
affichée sur l'écran de profil depuis le J2 (D-004). Une relecture ne se « marque traitée »
pas : les deux seules sorties sont de transmettre la réponse ou de la masquer, parce
qu'une réponse laissée en revue n'est jamais arrivée à son destinataire.

### La base

Migrations **v1 à v7**, et **toutes sont appliquées en production** : la v7 a été vérifiée
le 20 août 2026 en enregistrant puis en relisant un consentement réel en ligne. Comme les
migrations s'appliquent en séquence, cette vérification vaut pour les précédentes.

- **v3** `journal_entries`, `crisis_flags` · **v4** `reports`, `push_subscriptions`, rôle
  de modération · **v5** tags d'affinité, jour local de partage, `responses` · **v6** une
  réponse par personne et par entrée · **v7** `consents`, preuve du consentement avec sa
  version.
- `crisis_flags` vise une entrée **ou** une réponse, et sa trace survit volontairement à la
  purge à 90 jours.

Trois garanties du J4 tiennent à des **index uniques partiels**, pas à un comptage relu au
moment d'écrire : un partage par jour local et par personne, trois réponses par entrée, une
réponse par personne et par entrée. Le `where status <> 'bloque'` de ces index n'est pas un
détail — c'est ce qui empêche qu'une entrée bloquée coûte sa journée à son auteur, et que
des réponses inacceptables ferment une entrée à toute réponse utile.

**La purge à 90 jours existe en `npm run purge`, mais rien ne la déclenche toute seule.**
C'est une décision en attente, pas un oubli — voir `DEPLOIEMENT.md`.

### L'apparence

**L'identité visuelle est la nuit, et il n'y a qu'un thème** (D-009) : bleu de nuit, l'or
comme lumière *et* comme action, la lavande pour ce qui vient des autres. Le réglage
clair/sombre du système n'est plus consulté. Voir `docs/CHARTE_GRAPHIQUE.md` — et son point
ouvert : **la lisibilité en plein soleil est à vérifier pendant le test en groupe fermé**,
c'est le seul argument sérieux contre le thème unique.

**Le lancement joue l'allumage** (D-010, `src/components/Splash.tsx`) : un voile plein
écran où le point d'or s'allume, où les trois présences glissent d'un tiers de tour et se
posent, où le nom arrive — 1,05 s, puis il s'efface et se démonte. Il n'attend rien,
l'application est prête derrière lui, et il ne joue qu'au chargement de la page. C'est la
**deuxième et dernière** animation du produit, avec la respiration de la lueur.

**Le paquet pèse 85,70 ko compressés** (82,40 de JS, 3,30 de CSS), dont l'essentiel vient
des motifs du filtrage embarqués dans l'application. C'est le prix d'un garde-fou qui
fonctionne hors ligne, et il se surveille : la taille du paquet est une métrique produit
sur la zone cible.

### Ce qui bloque, et ce qui traîne

- **Les mentions légales** — identité de l'éditeur, adresse de contact publique, statut de
  la démarche APDP. **Bloquant avant tout test avec de vraies personnes.**
- **Un compte de sonde orphelin en production**, créé le 20 août 2026 sans conserver sa
  réponse : ni cookie, ni code, donc impossible à supprimer autrement qu'en base. Aucun
  contenu, aucun consentement.
- **Le mot de passe Neon a transité par une conversation** : il est compromis et doit être
  remplacé, pas surveillé (console Neon, puis `DATABASE_URL` sur Vercel, puis
  **redéploiement**).
- La déclaration de purge automatique, les courriels au CNHU et à l'ABMS, l'appel de nuit
  au CNHU, la gratuité du 7344 depuis Celtiis.

Projet personnel, dépôt GitHub privé `Momansa96/lueur`. Deux branches : `develop`, où l'on
commite directement, et `main` = production. Voir « Manière de développer ».

## Hiérarchie des documents

Six documents dans `docs/`, et le cahier des charges, **absent du dépôt** :

| Document | Rôle |
|---|---|
| `DECISIONS.md` | Journal des décisions structurantes. **Prime sur tout le reste.** |
| `REVUE_CAHIER_DES_CHARGES.md` | Revue critique du cahier des charges, avec les vérifications documentaires du 15 août 2026 |
| `PLAN_DE_DEVELOPPEMENT.md` | Découpage en jalons 0 à 6 et socle technique |
| `DEPLOIEMENT.md` | Mise en ligne Vercel et création du projet Neon |
| `RESSOURCE_D_AIDE.md` | Provenance et vérification des numéros affichés. **Un numéro n'entre dans l'app qu'après y être consigné.** |
| `CHARTE_GRAPHIQUE.md` | Couleurs, marque, typographie, et ce qui ne changera pas |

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
scripts/     outillage local (generate-icons.mjs)
src/         PWA — React + Vite + TypeScript          [en place]
shared/      code partagé front/back : filtrage de contenu            [en place]
backend/     Node.js + Express + TypeScript, modules par domaine    [jalon 2]
```

**Trois cibles TypeScript** : `tsconfig.app.json` (`src/`), `tsconfig.node.json` (config
Vite et `scripts/`) et `tsconfig.backend.json` (`backend/`, `api/`), assemblées par
`tsconfig.json` en mode solution.

**`shared/` n'a pas de cible à lui : il est inclus dans les deux qui l'utilisent.** Ce
n'est pas un raccourci — c'est ce qui prouve que le code partagé compile réellement dans
les deux environnements, celui du navigateur et celui de Node, à chaque `npm run types`.
Une quatrième cible l'aurait vérifié dans un troisième environnement qui n'existe nulle
part. Ses imports relatifs portent une extension `.js`, comme ceux du backend et pour la
même raison (voir `DEPLOIEMENT.md`).

Les deux valeurs de profil (D-004) restent malgré tout recopiées de part et d'autre : elles
datent d'avant `shared/`, et les déplacer maintenant changerait un format persisté pour un
gain nul.

**TypeScript est épinglé en 6.0.3**, pas en 7.x : aucune version publiée de
`typescript-eslint` n'accepte TypeScript 7 (peer `<6.1.0`), le job `lint` serait donc
impossible. À relever quand l'écosystème suivra.

| Sujet | Choix |
|---|---|
| Stockage local | IndexedDB, encapsulé dans `src/storage/` — jamais d'accès direct depuis un écran |
| Hébergement | Monorepo sur **Vercel** (PWA + backend), base **Neon** en région Francfort, fonctions Vercel sur `fra1` (D-002) |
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

La v1 ne contenait volontairement que le magasin `preferences`. La v2, livrée au jalon 1, y
a ajouté `moodCheckins` et `journalEntries` : le chemin de migration a donc été exercé pour
de vrai, tôt, sur des bases déjà installées — c'était le but. `src/storage/__tests__/schema-upgrade.test.ts`
couvre ce passage.

## Commandes

```sh
npm run dev            # serveur de développement Vite
npm run build          # tsc -b puis build de production
npm run preview        # sert le build (nécessaire pour tester le service worker et l'install PWA)

npm run lint           # ESLint puis Prettier --check
npm run lint:fix       # corrige les deux
npm run types          # tsc -b --force sur toutes les cibles, puis types:function
npm run types:function # compile api/index.ts comme Vercel le fait (nodenext).
                       # Les imports relatifs de backend/ et api/ portent une
                       # extension .js pour ca : sans elle, la fonction ne compile
                       # pas en ligne alors que tsc -b reste vert. Voir DEPLOIEMENT.md.

npm run migrate        # applique les migrations Postgres sur DATABASE_URL
npm run purge          # supprime le contenu partage de plus de 90 jours (jamais un compte)

npm test               # suite complète, une fois
npm run test:watch     # mode veille
npx vitest run src/storage/__tests__/migrations.test.ts   # un seul fichier
npx vitest run -t "laisse lisibles"                        # un seul test, par son nom

# Les tests d'integration Postgres sont ignores sans cette variable. Ils vident le
# schema public : jamais sur une base qui contient quelque chose. Voir docs/DEPLOIEMENT.md.
TEST_DATABASE_URL="postgresql://postgres:lueur@localhost:55432/lueur" npm test

node scripts/generate-icons.mjs   # régénère les icônes PWA après un changement de couleur
```

Les trois mêmes jobs tournent en CI (`.github/workflows/ci.yml`) sur chaque push vers
`main`/`develop` : `lint`, `types`, `tests`. Comme on pousse directement sur `develop`
(voir « Manière de développer »), **la CI est la revue** : un push rouge se corrige tout
de suite, il ne s'accumule pas dans une branche.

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
- **Les prompts de journal invitent à décrire une sensation ou un fait concret**, jamais à
  expliquer pourquoi on va mal — c'est ce qui sépare le journal de la rumination. Aucun ne
  suppose un contexte occidental, un emploi salarié ou un suivi thérapeutique.
- **Les tags d'affinité sont une liste fermée**, une quinzaine au plus, sans texte libre :
  le texte libre désanonymise. Ils nomment des états (« Isolement », « Charge mentale »),
  jamais des situations (« Licenciement à Porto-Novo ») — un tag trop précis est identifiant
  dans une petite communauté.
- **Le filtrage de contenu vit dans `shared/`, une seule implémentation, deux appels** :
  le client pour le retour immédiat, le serveur comme autorité. Le serveur ne fait jamais
  confiance au verdict du client. Le module est documenté pour ce qu'il est — un
  ralentisseur, pas une barrière. Ses motifs couvrent le français, l'argot local et si
  possible le fon et le yoruba, périphrases comprises — et prévoient les faux positifs
  évidents (« je me tue au travail », paroles de chanson) : un garde-fou qui se déclenche
  sans cesse est contourné par les utilisateurs comme par la modération.
- **Toute logique de « jour » se calcule dans le fuseau de l'appareil ou de l'utilisateur**,
  jamais en UTC : unicité du check-in quotidien, quotas de partage, rappels.
- **Le quota de réponses se pose par entrée reçue (2 ou 3), pas par Oreille émettrice.**
  Brider les Oreilles réduit l'offre là où elle manque déjà. Le cercle vide est le risque
  produit numéro un.
- **Code de récupération : six mots** de la liste BIP39 française, soit 66 bits — cinq
  mots n'en donnent que 55 et rateraient le plancher de 60 (D-003). Format
  `lueur-<préfixe public indexé>-<mots secrets hachés>`. La liste est recopiée figée dans
  le dépôt, jamais tirée d'une dépendance : elle fait partie du format persisté. La saisie
  est normalisée (minuscules, accents retirés), et le message d'échec de récupération est
  identique quelle que soit la cause, corps **et** temps de réponse.
- **Tableau de bord d'humeur : points bruts**, sans courbe de tendance ni moyenne, et pas
  de vue 30 jours par défaut. Une courbe est une interprétation.
- **Pas de scroll infini** dans le cercle : pagination explicite, volumes courts.
- **La purge à 90 jours ne touche que le contenu partagé**, jamais le local, jamais un
  compte.
- **Aucun délai de traitement des signalements n'est annoncé** dans les textes légaux : on
  décrit ce qui est fait (« relus par une personne, aussi vite que possible »), sans chiffre.
  Un délai annoncé sur de la détection de crise est un engagement intenable seul, et il
  expose.
- **Les textes légaux disent ce qui est perdu** si l'appareil change ou si le code de
  récupération est oublié. Le disclaimer est visible à l'inscription **et** accessible en
  permanence depuis les réglages, pas seulement dans les CGU. Ces textes sont versionnés :
  le consentement enregistre la version acceptée.
- **La règle de saturation de la modération s'écrit à froid**, avant d'en avoir besoin :
  ce qui se passe si le volume de signalements dépasse la capacité de relecture — par
  exemple suspendre les nouvelles inscriptions plutôt que laisser la file prendre du retard.
  Une règle écrite sous pression est une règle qu'on n'applique pas.
- **L'application tutoie**, tranché en validant les prompts de journal. Le vouvoiement
  installerait une distance de service administratif là où la promesse est le pair-à-pair.
- **Aucun émoji, aucun dégradé linéaire, aucune revendication thérapeutique, aucune
  formulation culpabilisante** (streaks et rappels compris). Chaque chaîne visible passe
  par un contrôle de ton avant d'être commitée, y compris les messages d'erreur.

## Contexte réglementaire

Loi n° 2017-20 (Code du numérique béninois), Livre 5, sous contrôle de l'**APDP**.
L'article 394 classe les données de santé en données sensibles, soumises à **autorisation
préalable**, avec 45 jours d'instruction annoncés sur dossier complet.

D-001 sort du périmètre serveur l'essentiel de ces données. La démarche APDP ne bloque
**ni le développement, ni le test en groupe fermé** — elle bloque l'ouverture publique.

## Manière de développer

**Side project personnel.** Les conventions Sprintalys importées par le `CLAUDE.md` global
ne s'appliquent pas : ni GitLab, ni tickets, ni agent à consulter, ni cérémonie. Ce fichier
fait foi, seul, et il reste court exprès.

On commite directement sur `develop`, la CI au push fait la revue, `develop` part vers
`main` à la livraison. Pas de branche par sujet, pas de PR, pas d'issues.

Rien de provisoire dans le dépôt : un contenu qui manque — prompts, tags, textes légaux —
s'écrit et se valide avant le commit qui l'utilise, plutôt que d'atterrir dans un backlog.

### Les deux seules choses qui arrêtent le développement

Elles ne sont pas de la rigueur de process : quelqu'un peut être blessé.

- **Aucun numéro d'aide n'entre dans l'app avant d'avoir été obtenu auprès de la structure
  et réellement composé**, de jour comme de nuit. Il n'existe aucune ligne nationale
  d'écoute psychologique au Bénin (revue §7.1) ; pistes à démarcher : la ligne verte
  **7344 de l'ABMS** et le service de psychiatrie du **CNHU de Cotonou**, à qui il faut
  demander l'autorisation d'afficher le numéro, les horaires réels, et **que les
  téléconseillers soient prévenus**. Jamais le 117, c'est la Police Républicaine.
- **Le garde-fou de crise existe avant qu'une ligne puisse être partagée** (d'où J3 avant
  J4).

Le reste — démarche APDP, nom de domaine, recrutement des Oreilles — conditionne
l'ouverture publique, pas le code.

### Conventions d'écriture

- **Identifiants de code en anglais** (`readPreference`, `useDisplayMode`, `SCHEMA_VERSION`),
  **tout le reste en français** : commentaires, commits, documents. Les valeurs
  d'énumération métier restent en français quand elles viennent des documents
  (`en_revue`, `publie`, `bloque`).
- **Fichiers** : composants et écrans en `PascalCase`, le reste en `kebab-case`. Tests dans
  `__tests__/<sujet>.test.ts`.
- **Commits en français, le pourquoi avant le quoi.** Le diff dit déjà ce qui change.
- **Pas de version dans un nom de fichier** — pas de `ScreenV2`. On remplace, on ne
  juxtapose pas.
- Les commentaires expliquent **pourquoi**. Un commentaire faux est pire que pas de
  commentaire : quand le comportement change, le commentaire change dans le même commit.
- **Une procédure non triviale qui réussit se consigne immédiatement** dans `docs/`.
- Les commentaires du code écrits au jalon 0 sont **non accentués**, par simple cohérence
  avec l'existant. Les documents de `docs/` et les chaînes affichées à l'utilisateur, elles,
  sont accentuées normalement.
