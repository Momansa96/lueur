# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## État du dépôt

**Jalon 1 posé** (18 août 2026) : l'application locale est complète et livrable seule, sans
compte ni serveur. Six écrans (`Onboarding`, `Home`, `Mood`, `Journal`, `JournalHistory`,
`Settings`) routés par `src/App.tsx`, schéma IndexedDB en v2 (check-in d'humeur, journal
privé, réglages), export complet et suppression totale des données.

Rappel du jalon 0 (15 août 2026), toujours valable : Vite + React + TypeScript, PWA
installable, couche IndexedDB avec migrations, CI GitHub Actions.

Prochain jalon : J2, compte anonyme et backend.

Projet personnel, dépôt GitHub privé `Momansa96/lueur`. Deux branches : `develop`, où l'on
commite directement, et `main` = production. Voir « Manière de développer ».

## Hiérarchie des documents

Trois documents dans `docs/`, et un quatrième **absent du dépôt** :

| Document | Rôle |
|---|---|
| `DECISIONS.md` | Journal des décisions structurantes. **Prime sur tout le reste.** |
| `REVUE_CAHIER_DES_CHARGES.md` | Revue critique du cahier des charges, avec les vérifications documentaires du 15 août 2026 |
| `PLAN_DE_DEVELOPPEMENT.md` | Découpage en jalons 0 à 6 et socle technique |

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
| Base serveur | Postgres chez **Neon, région Francfort**, backend co-localisé dans la même région (D-002). La combinaison backend sur VPS + base Neon est écartée |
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
npm run types          # tsc -b --force sur toutes les cibles

npm test               # suite complète, une fois
npm run test:watch     # mode veille
npx vitest run src/storage/__tests__/migrations.test.ts   # un seul fichier
npx vitest run -t "laisse lisibles"                        # un seul test, par son nom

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
- **Ne jamais afficher le 117** : c'est la Police Républicaine, malgré ce qu'en disent les
  annuaires internationaux de lignes d'aide. Aucun numéro n'entre dans l'app avant d'avoir
  été réellement composé, de jour comme de nuit.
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

**Projet personnel, pas un projet Sprintalys.** Les conventions Sprintalys importées par le
`CLAUDE.md` global ne s'appliquent pas ici : ni GitLab, ni tickets, ni jalons d'outil, ni
consultation d'un agent avant de décider. Ce fichier fait foi, seul. Ne pas rajouter de
cérémonie.

**On développe directement sur `develop`.** Pas de branche par sujet, pas de pull request,
pas d'issues GitHub. Un changement cohérent, c'est un commit poussé sur `develop`, et la CI
qui tourne au push **est** la revue : un push rouge se corrige dans la foulée. `main` reste
la branche de production, et la promotion de `develop` vers `main` demande un **accord
explicite** — c'est le seul point de passage qui subsiste, et il vaut pour une livraison,
jamais pour une série.

**Une action humaine se traite au moment où on la rencontre**, dans la même session. Il n'y
a plus de backlog d'actions manuelles, plus de valeur d'attente, plus de marqueur à
retirer plus tard : **rien de provisoire n'entre dans le dépôt**. Ni numéro fictif, ni
texte non relu, ni liste « à valider ensuite ». Si le code a besoin d'un contenu — prompts,
tags, motifs de risque, textes légaux —, ce contenu s'écrit et se fait valider avant le
commit qui l'utilise.

Ce qui a été supprimé en même temps que cette bascule : le mécanisme `PROVISOIRE_`,
`scripts/provisoire.sh`, le job CI du même nom et `docs/ACTIONS_MANUELLES.md`. Le garde-fou
n'a plus d'objet dès lors que rien de provisoire n'est écrit — mais c'est **la règle
ci-dessus qui porte désormais seule** ce que la CI empêchait : plus rien n'arrête
techniquement la livraison d'une valeur non validée.

### Ce qui arrête le développement

Quatre choses ne peuvent pas être produites depuis une session de code. Quand le
développement les rencontre, **il s'arrête** : on ne code pas la fonctionnalité, on ne pose
pas de valeur d'attente, on énonce ce qu'il faut obtenir et on attend.

- **Une ressource d'aide réelle, puis composée.** Les vérifications du 15 août 2026
  (revue §7.1) ont établi qu'il n'existe aucune ligne nationale d'écoute psychologique au
  Bénin. Deux pistes : la ligne verte **7344 de l'ABMS** — gratuite, anonyme,
  téléconseillers formés, périmètre actuel hors santé mentale — et le service de psychiatrie
  du **CNHU de Cotonou**. « Un partenariat » est trop vague : il faut l'autorisation
  d'afficher le numéro en contexte de détresse, les horaires réels, la gratuité effective
  sur tous les réseaux, **que les téléconseillers soient prévenus** qu'ils recevront des
  appels venant de Lueur, et un contact nommé pour signaler un dysfonctionnement. Afficher
  un numéro sans prévenir celui qui décroche, c'est déverser du volume non préparé sur un
  service qui n'a pas dit oui. Si les deux refusent : liste de lieux avec horaires réels
  plus le 112 pour l'urgence vitale, et la promesse d'escalade se reformule honnêtement au
  lieu de se maquiller. Ensuite seulement, **appeler** — de jour et de nuit, depuis au moins
  deux opérateurs : un numéro qui sonne dans le vide à 3 h du matin transforme un moment de
  détresse en confirmation d'abandon.
- **La démarche APDP**, qui suppose d'avoir tranché avant elle la structure juridique : une
  personne physique peut être responsable de traitement, mais c'est elle qui porte la
  responsabilité, et sur une application de santé mentale ouverte au public le choix d'une
  association ou d'une société s'arbitre avant le dépôt, pas après un incident.
- **Le nom de domaine** — seul coût réel du projet, de l'ordre de 10 à 15 € par an.
- **Le noyau d'Oreilles**, recruté à la main avant d'ouvrir le cercle. Le recrutement
  naturel amène des personnes en traversée, pas des Oreilles : le ratio nécessaire est
  l'inverse du ratio spontané, et le cercle vide est le risque produit numéro un.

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
