# Plan de développement — Lueur

Rédigé le 15 août 2026. Découle du cahier des charges v1.0, de
[REVUE_CAHIER_DES_CHARGES.md](REVUE_CAHIER_DES_CHARGES.md) et de la décision D-001
consignée dans [DECISIONS.md](DECISIONS.md).

Les contenus et démarches qui dépendent d'une action humaine ne sont plus reportés : ils se
traitent au moment où le développement les rencontre, et **rien de provisoire n'entre dans
le dépôt**. Les quatre actions qui ne peuvent pas être produites depuis une session de code
— ressource d'aide, démarche APDP, nom de domaine, noyau d'Oreilles — arrêtent le
développement de la fonctionnalité concernée. Voir « Manière de développer » dans le
`CLAUDE.md` du projet.

**Ce document dit ce qui est prévu, pas ce qui est fait.** L'état réel du dépôt est tenu
dans le `CLAUDE.md` du projet, et à un seul endroit exprès : un état recopié dans deux
documents est un état qui se périme dans l'un des deux.

**Sommaire** — 1. Principes · 2. Socle technique · 3. Jalon 0 · 4. Jalon 1 · 5. Jalon 2 ·
6. Jalon 3 · 7. Jalon 4 · 8. Jalon 5 · 9. Jalon 6 · 10. Ce qui reste hors périmètre

---

## 1. Principes de découpage

**Chaque jalon se termine par quelque chose d'utilisable ou de vérifiable de bout en
bout.** Pas de jalon qui livre une couche technique sans son chemin complet : écran, appel
réseau, contrôleur, service, écriture réelle. Un module non appelé n'existe pas.

**La sécurité précède le partage.** L'ordre du cahier des charges (cercle en phase 2,
sécurité en phase 3) est inversé : aucun contenu ne peut être partagé avant que le
filtrage, le garde-fou et l'outil de modération existent. C'est la re-priorisation §5.1 de
la revue.

**Le jalon 1 est livrable seul.** À la fin du J1, Lueur est une application locale
complète et utile, sans compte ni serveur. C'est le repli si le reste prend l'eau, et
c'est ce qui permet de tester avec de vraies personnes très tôt.

**Ordre de branche** : on commite directement sur `develop`. Pas de branche par sujet, pas
de pull request, pas d'issues. `develop` est promue vers `main` à la livraison, sur accord
explicite.

---

## 2. Socle technique

### 2.1 Structure du dépôt

```
docs/                     documents durables (ce fichier, revue, décisions, actions)
scripts/                  outillage local (seed, purge manuelle, génération de codes)
shared/                   code partagé front/back : types, filtrage de contenu, constantes
src/                      application PWA
  assets  components  config  contexts  data  hooks  navigation
  screens  services  storage  theme  types  utils
backend/
  src/
    common  config  data  entities  migrations  utils
    modules/<domaine>/    <domaine>.controller.ts  <domaine>.service.ts  dto/
```

`shared/` porte notamment le filtrage de contenu : le client l'exécute pour un retour
immédiat, le serveur l'exécute comme autorité. **Une seule implémentation, deux appels** —
deux copies divergeraient, et c'est la copie serveur qui compte.

### 2.2 Choix techniques

| Sujet | Choix | Note |
|---|---|---|
| Front | React + Vite + TypeScript, PWA | Conforme au cahier des charges |
| Stockage local | IndexedDB, encapsulé dans `src/storage/` | Jamais d'accès direct depuis un écran |
| Backend | Node.js + Express + TypeScript | Découpage par domaine sous `modules/`, comme la convention le prévoit |
| Base | Postgres | Neon, région Francfort, backend co-localisé — voir D-002, qui renverse les §4.4 et §7.4 de la revue |
| Session | Jeton opaque en cookie `httpOnly` + `SameSite=Strict` | Corrige le défaut §2.4 de la revue |
| Tests | Vitest côté app (`__tests__/<sujet>.test.ts`), Jest ou Vitest côté backend (`<sujet>.spec.ts`) | |

**Pas d'émojis, pas de dégradé linéaire.** Icônes natives de la plateforme.

### 2.3 Intégration continue, dès le jalon 0

Trois jobs, à chaque push sur `develop` et sur `main` :

1. `lint` — ESLint + Prettier, front et back.
2. `types` — `tsc --noEmit` sur les cibles existantes (`src/` aujourd'hui ; `shared/` et
   `backend/` reçoivent la leur avec leur premier module réellement utilisé).
3. `tests` — la suite complète. Un test non exécuté par la CI ne protège rien.

Comme on pousse directement sur `develop`, **ces trois jobs sont la revue**. Un push rouge
se corrige tout de suite.

---

## 3. Jalon 0 — Fondations

**Objectif** : un squelette installable, avec la persistance locale et la CI en place.

**Livrable vérifiable** : la PWA s'installe sur un téléphone, écrit une valeur en
IndexedDB, et la relit après redémarrage du téléphone.

### Tâches

- Initialiser le dépôt : `develop`, branche de production, `.gitignore`, `CLAUDE.md` du
  projet.
- Vite + React + TypeScript. Configuration des cibles TypeScript.
- Les trois jobs de CI (§2.3).
- Manifest PWA, icônes, service worker minimal (coquille applicative en cache, pas de
  cache de données).
- **Couche `src/storage/`** : ouverture de la base IndexedDB, **numéro de version et
  fonction de migration dès la v1**. Une base locale sans mécanisme de migration est une
  dette qu'on paie au premier changement de schéma, sur les appareils des utilisateurs, et
  sans possibilité de correction à distance.
- Thème : couleurs, typographies, composants de base. Sobre, sans dégradé.
- **Détection du mode d'affichage** (`display-mode: standalone`) exposée par un hook.
- `navigator.storage.persist()` demandé au premier lancement là où c'est honoré.

### Tests

- Migration de schéma local : ouvrir une base en v1, appliquer la migration v2, vérifier
  que les données de la v1 sont toujours lisibles. **Ce test doit échouer si la fonction
  de migration est vide** — sinon il ne prouve rien.
- Persistance : écrire, recharger la page, relire.

---

## 4. Jalon 1 — Cœur local, application livrable

**Objectif** : l'application est utile, entièrement hors ligne, sans compte ni serveur.

**Livrable vérifiable** : installer la PWA, faire un check-in, écrire une entrée de
journal, couper le réseau, tout relire, rouvrir le lendemain et voir l'historique.

### 4.1 Premier lancement et avertissement d'installation

- Écran d'accueil, disclaimer visible (« Lueur ne remplace pas un accompagnement
  professionnel »), consultable ensuite depuis les paramètres.
- **Écran d'installation, central sur iOS.** Tant que l'app n'est pas en mode standalone
  sur iOS, un bandeau persistant explique que le navigateur peut effacer le journal après
  sept jours sans ouverture, et montre le geste (Partager, puis « Sur l'écran d'accueil »).
  Formulation honnête, sans dramatiser. Voir D-001 pour le fondement technique.
- Sur Android, même écran, sans l'avertissement de suppression.

### 4.2 Check-in d'humeur

- Cinq niveaux, une interaction par jour, horodatée.
- **Unicité par jour calculée dans le fuseau de l'appareil**, pas en UTC.
- Streak formulé en positif. Aucune mention de perte, aucune relance culpabilisante.

### 4.3 Journal guidé privé

- Prompts tournants issus de `src/data/prompts.ts` — 15 à 20 questions, validées avant
  d'être commitées.
- Pas de champ libre à l'ouverture : on entre par un prompt.
- Limite de caractères validée à la saisie.
- Journal privé illimité, stocké localement.

### 4.4 Tableau de bord d'humeur

- Historique 7 et 30 jours, **points bruts, sans courbe de tendance ni moyenne**, et pas
  de vue 30 jours par défaut. Fondement : §4.5 de la revue — une pente descendante montrée
  à quelqu'un en dépression est une interprétation, même sans texte.
- Aucun commentaire généré.

### 4.5 Paramètres et export

- Accessibles en deux clics depuis n'importe quel écran.
- Rappel in-app : activer/désactiver, heure, jours. Purement local à ce stade.
- **Export du journal** dans un fichier, avec un avertissement clair : le fichier exporté
  n'est plus protégé par l'app.
- Suppression de toutes les données locales, avec confirmation.

### Tests

- Check-in à 23 h 50 puis à 00 h 10 dans le fuseau de l'appareil : **deux jours
  distincts**. Le même scénario en UTC doit être ce qui casse si la logique est fausse.
- Deux check-ins le même jour : le second remplace ou est refusé, jamais dupliqué.
- Entrée de journal écrite hors ligne, relue après rechargement.
- Export : le fichier produit contient bien toutes les entrées, y compris les plus
  anciennes.

**À la fin du J1, l'application peut être mise entre les mains de quelques personnes.**
C'est le premier vrai retour utilisateur, et il coûte zéro risque juridique.

---

## 5. Jalon 2 — Compte anonyme et backend

**Objectif** : le socle serveur et l'identité anonyme, sans qu'aucun contenu sensible n'y
transite encore.

**Livrable vérifiable** : créer un compte sur un navigateur, noter le code, le saisir sur
un autre navigateur, retrouver le compte, puis le supprimer et constater que le code ne
fonctionne plus.

### Tâches

- Backend Express, structure par domaines, configuration, connexion Postgres, migrations.
- Schéma initial : `users`, et la table des tentatives de récupération. **Ni
  `mood_entries` ni les entrées privées** — ils restent sur l'appareil (D-001).
- **Génération du code de récupération** : six mots tirés de la liste BIP39 française
  figée dans le dépôt, soit 66 bits (D-003 — cinq mots n'en donneraient que 55). Format
  `lueur-<prefixe public>-<mots secrets>` : le préfixe est stocké en clair et indexé pour
  permettre la recherche, le reste est haché. Fondement : §2.3 de la revue.
- Affichage unique du code, avec l'avertissement sur la perte définitive **et** sur le
  fait qu'il ne récupère pas le journal (D-001).
- **Session** : jeton opaque en cookie `httpOnly` + `SameSite=Strict`, révocable.
  IndexedDB ne garde qu'un drapeau « ce navigateur a un compte ».
- Écran de récupération : message d'échec **identique quelle que soit la cause**, pour ne
  donner aucun indice exploitable. Limitation progressive des tentatives.
- Choix et modification du type de profil.
- Suppression de compte : décider et implémenter le sort des données liées.

### Tests

- Le message et le délai de réponse d'un code inexistant sont **indiscernables** de ceux
  d'un code au bon format mais faux. Un test qui compare les deux réponses, corps et
  temps.
- La limitation de tentatives se déclenche, et son test prouve le blocage effectif, pas
  seulement l'appel à une fonction de comptage.
- Recherche par préfixe : retrouver un compte parmi plusieurs milliers sans parcourir la
  table.
- Après suppression, le code ne rend plus rien.

---

## 6. Jalon 3 — Sécurité du contenu, avant tout partage

**Objectif** : tout l'appareillage de protection existe avant qu'une seule ligne puisse
être publiée.

**Livrable vérifiable** : soumettre à l'API un contenu contenant un numéro obfusqué et un
contenu à risque, constater qu'aucun des deux n'est publiable, et les retrouver dans
l'outil de modération.

### 6.1 Filtrage, dans `shared/`

- Blocage des coordonnées : numéros, liens, identifiants de réseaux sociaux, adresses
  e-mail, **y compris les formes écrites en toutes lettres ou espacées**.
- Détection de signaux de risque : liste de motifs couvrant le français, l'argot local et
  si possible le fon et le yoruba, périphrases et faux positifs évidents compris. Elle
  s'écrit et se valide avant le code qui l'utilise.
- Exécuté côté client pour le retour immédiat, **et côté serveur comme autorité**. Le
  serveur ne fait jamais confiance au verdict du client.
- Le module est documenté pour ce qu'il est : un ralentisseur, pas une barrière (§2.5 de
  la revue). Ce commentaire fait partie du livrable.
- **Faire relire les motifs en fon, en yoruba et en français local par des locuteurs**,
  avant l'ouverture. Ce qui est dans le dépôt au 19 août 2026 est un point de départ écrit
  sans eux : le français est couvert sérieusement, les trois autres non. Le piège est
  documenté dans le code — en yoruba, `ku` est le verbe « mourir » **et** le mot des
  salutations courantes, si bien qu'un motif trop large se déclencherait sur tous les
  bonjours. C'est une action humaine, au même titre que les quatre autres.

### 6.2 Garde-fou de crise

- À la soumission, avant toute publication.
- **La ressource d'aide s'affiche immédiatement à l'écran**, indépendamment du sort de la
  publication. C'est le correctif du défaut §2.1 de la revue, et il n'est pas négociable.
- Contenu de la ressource : **obtenu et composé pour de vrai avant d'être codé**. C'est
  l'une des quatre actions qui arrêtent le développement.
- L'entrée n'est pas publiée dans le cercle ; elle bascule dans le journal privé local de
  la personne, avec un message qui ne se lit pas comme un rejet.
- Enregistrement dans `crisis_flags`, table capable de viser **aussi bien une entrée
  qu'une réponse** — correction de l'incohérence relevée en §3 de la revue.

### 6.3 Modèle de données du contenu partagé

- `journal_entries` côté serveur ne contient **que** les entrées partagées, avec une
  colonne `status` (`en_revue`, `publie`, `bloque`).
- Suppression du booléen `flagged_risk` : `crisis_flags` est l'unique source de vérité.
- `reports` avec unicité sur (signaleur, cible).
- Table des abonnements push créée dès maintenant, même si le push est hors MVP.

**Complété le 20 août 2026** : le garde-fou existe et il est appelé — c'est le partage au
cercle qui l'appelle. Une entrée à risque n'est pas publiée, elle est écrite avec le statut
`bloque` et signalée dans la même instruction ; le client, lui, a déjà affiché la ressource
d'aide avant l'appel, donc sans dépendre du réseau. Une réponse de soutien passe le même
contrôle : `crisis_flags` sait viser une réponse depuis la v3, et une Oreille peut aller mal.

**Un écart assumé avec le §6.3 ci-dessous** : une entrée bloquée pour *coordonnées* n'est
pas écrite du tout et n'entre donc pas dans l'outil de modération. Un numéro se corrige en
deux secondes par la personne elle-même ; faire entrer chaque numéro dans la file humaine
noierait celle qui doit rester courte pour que le seuil de saturation garde un sens (D-005).

### 6.4 Outil de modération

Minimal mais réel, sinon la modération n'existe pas :

- Liste des `reports` et `crisis_flags` ouverts, triés par ancienneté.
- Lire, masquer un contenu, marquer traité ou rejeté.
- Accès restreint, séparé du reste de l'application.

**Fait le 19 août 2026** — `backend/modules/moderation/`, rendu par le serveur à
`/api/moderation`. Une seule file, les deux origines mélangées et triées par ancienneté :
deux files séparées produiraient deux retards séparés, dont l'un passerait inaperçu.
L'accès tient au rôle `moderation` sur le compte, un visiteur sans le rôle reçoit un `404`.
La règle de saturation est écrite (D-005) et affichée.

Ce qui manque encore, et qui n'est pas de la modération : **rien ne crée de `reports`**
— le signalement est un geste d'utilisateur, il arrive avec le cercle au jalon 4. La file
sait déjà les afficher.

### Tests

- **Le test du scénario d'attaque part avec le correctif** : numéro en toutes lettres,
  e-mail obfusqué, pseudo espacé caractère par caractère. Chacun doit être bloqué.
- Un contenu marqué à risque **n'apparaît sur aucun chemin de lecture** du cercle. Le test
  couvre l'écriture *et* la lecture — un filtre appliqué à un seul des deux est le défaut
  classique.
- Un client modifié qui prétend que le contenu est propre ne passe pas le contrôle
  serveur.
- Deux signalements du même utilisateur sur la même cible : un seul enregistrement.

---

## 7. Jalon 4 — Cercle de partage

**Objectif** : la mise en relation, sur un terrain déjà protégé.

**Livrable vérifiable** : depuis deux comptes, partager une entrée et y répondre, en
respectant les quotas, avec signalement fonctionnel des deux côtés.

### Tâches

- Partage d'une entrée du journal vers le cercle : **copie explicite** du contenu local
  vers le serveur, avec confirmation de ce qui part. Le journal local reste la source.
- Tags d'affinité, liste fermée d'une quinzaine d'entrées, arrêtée avant d'être codée :
  des états, jamais des situations, un tag trop précis étant identifiant dans une petite
  communauté. **Fait le 20 août 2026** — quinze tags dans `shared/affinity-tags.ts`, un à
  trois par entrée, validés côté serveur comme côté client (D-006). Ce que la liste
  n'ouvre pas — détresse aiguë, violences subies, données sensibles — est gardé par un
  test.
- Flux du cercle, filtré par tags. **Pas de scroll infini** : pagination explicite,
  volumes courts.
- Réponses de soutien, **quota par entrée reçue (2 ou 3), pas par Oreille émettrice**.
  Fondement : §2.2 de la revue — brider les Oreilles réduit l'offre là où elle manque déjà.
- **File « sans réponse depuis 6 h »** remontée en tête pour les Oreilles. C'est le
  mécanisme anti-cercle-vide, pas un confort.
- **Relecture des premières réponses de chaque nouvelle Oreille** avant qu'elles soient
  visibles. Ce n'est pas une option : la promesse est déjà affichée à l'écran de profil
  livré au jalon 2 (D-004), ouvrir le cercle sans elle ferait mentir cet écran.
- Notification in-app « ta note a reçu une réponse », visible au prochain lancement.
- Signalement accessible sur chaque entrée et chaque réponse.
- Quotas de partage calculés **dans le fuseau de l'utilisateur**.
- Job de purge du contenu partagé à 90 jours. Il ne touche à rien de local.

**Fait le 20 août 2026**, notification in-app comprise — après une erreur d'arbitrage
qu'il faut consigner. Elle avait d'abord été remplacée par le seul volet « Mes partages »,
au motif qu'une notification au lancement dirait la même chose au même moment. C'était
faux : sans bandeau, quelqu'un qui a partagé n'apprend qu'on lui a répondu **que s'il pense
à ouvrir l'onglet**. Or toute la valeur du produit tient dans « être lu, et le savoir » —
le silence est précisément ce qu'on cherche à casser. Le bandeau existe donc, il passe
avant le rappel sur l'accueil, et il ne s'écarte pas : il disparaît quand la réponse a été
réellement affichée.

L'accueil ne fait **aucun appel réseau** tant que rien n'a été partagé depuis cet appareil,
et l'appel qu'il fait ensuite rend deux nombres — pas les textes. Le chemin quotidien reste
local (D-001), et les données mobiles se paient au volume.

Trois quotas tiennent à des index uniques partiels plutôt qu'à un comptage relu avant
d'écrire — un partage par jour local, trois réponses par entrée, une réponse par personne.
Le `where status <> 'bloque'` de ces index est ce qui empêche qu'une entrée bloquée coûte
sa journée à son auteur.

La purge existe (`npm run purge`) mais **n'est branchée sur aucune tâche planifiée** : une
tâche planifiée modifie le déploiement de production, c'est une décision à prendre avant
l'ouverture.

### Tests

- Quota de partage : la deuxième tentative du même jour est refusée ; à 00 h 01 dans le
  fuseau de l'utilisateur, elle passe.
- Une entrée ne reçoit jamais plus de N réponses, y compris en cas de soumissions
  concurrentes.
- La purge à 90 jours supprime le contenu partagé et **ne supprime aucun compte**.
- Une entrée bloquée au J3 reste invisible dans le flux.

---

## 8. Jalon 5 — Rappels

**Objectif** : le rappel doux, sans dépendre du Web Push.

- **Rappel in-app au lancement** : fonctionne partout, y compris sur iOS non installé.
  C'est le mécanisme retenu pour le MVP (§5.2 de la revue). **Fait le 19 août 2026** —
  `src/utils/reminder.ts`, affiché par l'accueil, écarté pour la journée d'un bouton. Il ne
  se déclenche qu'à l'ouverture de l'application : la limite est structurelle et assumée.
- Paramètres de notification livrés au J1. Ils sont restés lus par personne jusqu'au
  19 août 2026, l'écran des réglages annonçant entre-temps un rappel qui n'existait pas —
  corrigé, puis remis en même temps que le rappel, dans le même commit.
- Web Push (VAPID) **optionnel**, seulement si le reste est stable : abonnement lié au
  compte, planificateur côté serveur tenant compte du fuseau de chaque utilisateur — le
  `notif_hour` seul est un bug garanti (§3 de la revue).
- Formulations neutres, jamais alarmistes ni culpabilisantes.

---

## 9. Jalon 6 — Avant le lancement restreint

- Écran de consentement, avec **enregistrement de la version consentie et de
  l'horodatage**. Sans version, on ne sait pas à quoi la personne a consenti.
- CGU, politique de confidentialité, mentions — rédigés et relus avant d'être commités.
- Métriques : taux de complétion du check-in, part cercle contre privé, délai de réponse,
  signalements traités, désabonnements, et **la part des entrées partagées restées sans
  aucune réponse** — métrique de sécurité produit ajoutée par la revue.
- Blocage d'un utilisateur, masquage d'une entrée pour soi.
- Relecture de toutes les chaînes visibles : aucune valeur non validée, aucun numéro non
  composé, aucun texte non relu. C'est le feu vert de livraison, et il se fait à la main
  depuis la suppression du garde-fou de CI.
- Test avec un groupe fermé, avec le noyau d'Oreilles recruté au préalable.

---

## 10. Hors périmètre, à ne pas construire maintenant

Repris du cahier des charges §4, complété : messagerie privée temps réel, groupes animés,
chatbot, vérification de profil professionnel, application native, statistiques agrégées.

S'y ajoutent, issus des décisions prises depuis :

- **Synchronisation multi-appareil du journal** (D-001).
- **Sauvegarde chiffrée côté serveur** par une clé dérivée du code de récupération —
  piste v2 identifiée dans D-001, qui réglerait la perte de données sans remettre de
  contenu lisible sur le serveur.
- **Web Push**, sauf si le J5 se déroule sans accroc.
