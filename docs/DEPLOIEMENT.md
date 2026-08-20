# Déploiement — Lueur

Monorepo sur Vercel, base Postgres chez Neon (décision D-002). Le jalon 1 se déploie seul :
c'est une PWA statique, sans backend ni base.

---

## Vercel

**Prérequis** : le dépôt `Momansa96/lueur` sur GitHub, un compte Vercel.

1. Sur vercel.com, importer le dépôt (« Add New… » → « Project » → sélectionner `lueur`).
2. Vercel détecte Vite. Vérifier que les trois champs sont bien :
   - Build command : `npm run build`
   - Output directory : `dist`
   - Install command : `npm ci`
3. **Production branch : `main`.** `develop` produit alors des déploiements de
   prévisualisation à chaque push, et la production ne bouge qu'à la promotion — ce qui
   correspond exactement au flux du dépôt.
4. Déployer.

En ligne de commande, l'équivalent est `npx vercel` (prévisualisation) puis
`npx vercel --prod`.

### Ce que `vercel.json` règle, et pourquoi il ne faut pas le supprimer

**La réécriture de `/api/(.*)` vers `/api`, en premier.** `api/index.ts` ne sert que le
chemin `/api` exactement : sans cette règle, `POST /api/comptes` ne trouve aucune fonction
et tombe dans la réécriture suivante, qui rend l'`index.html` de l'application. Le client
reçoit alors du HTML là où il attend du JSON, et traite ça comme une panne serveur.
Constaté en production le 19 août 2026, avant l'ajout de la règle. **L'ordre compte** : la
première règle qui correspond gagne.

**La réécriture vers `index.html`.** Le routeur est écrit à la main et utilise de vraies
URL (`/journal`, `/humeur`, `/historique`, `/reglages`) via `pushState`. Sans réécriture,
rafraîchir la page sur `/journal` — ou rouvrir la PWA installée, qui redémarre sur la
dernière URL — renvoie un 404 : ces chemins n'existent pas sur le disque. Les fichiers
statiques réels sont servis avant les réécritures, `sw.js` et le manifeste ne sont donc
pas capturés.

**`Cache-Control: must-revalidate` sur `/sw.js`.** Un service worker mis en cache
longuement fige les utilisateurs sur une ancienne coquille, sans moyen de correction à
distance. Le fichier doit être revalidé à chaque chargement.

### Après le premier déploiement

Le service worker ne s'enregistre qu'en build de production : c'est donc le premier
endroit où l'installation PWA et le mode hors ligne se testent pour de vrai. Vérifier sur
un téléphone Android, et sur iOS l'ajout à l'écran d'accueil — sans lui, WebKit efface tout
le stockage après sept jours sans visite.

---

## Neon

**À créer maintenant, utilisé au jalon 2.**

1. Sur neon.tech, créer un projet nommé `lueur`.
2. **Région : AWS Europe (Frankfurt), `eu-central-1`.** C'est la plus proche du Bénin que
   Neon propose. Les fonctions Vercel doivent être réglées sur la même région (`fra1`) :
   une base à Francfort servie depuis Washington paierait un aller-retour sur chaque
   requête.
3. Récupérer la chaîne de connexion (console Neon → **Connect**).

### À quoi ressemble `DATABASE_URL`

```
postgresql://<utilisateur>:<mot de passe>@<point d'acces>.eu-central-1.aws.neon.tech/<base>?sslmode=require&channel_binding=require
```

Sur un projet créé par défaut, l'utilisateur est `neondb_owner`, la base `neondb`, le mot
de passe commence par `npg_`, et le point d'accès ressemble à `ep-<deux mots>-<identifiant>`.

**Neon en propose deux formes**, qui ne diffèrent que par le suffixe `-pooler` sur le point
d'accès. C'est **celle avec `-pooler`** qui va dans la variable du projet Vercel : les
fonctions sont éphémères et nombreuses, sans le pool côté Neon elles épuisent les
connexions Postgres.

**Pour les migrations, la chaîne `-pooler` fait l'affaire** : `npm run migrate` est passé
avec elle le 19 août 2026 (`Schema migre de v0 a v2.`). Le pool de Neon travaille en mode
transaction, ce qui rend la forme directe plus sûre pour du DDL long ou multi-instructions
— mais ce n'est pas un prérequis, et une seule chaîne à gérer vaut mieux que deux.

Trois détails qui évitent de chercher :

- `eu-central-1` doit bien être là, c'est Francfort (D-002).
- `channel_binding=require` est ignoré par le client `pg`, sa présence n'est pas un
  problème.
- `pg` avertit que `sslmode=require` est aujourd'hui traité comme `verify-full`, et que
  ça changera en `pg` v9 pour suivre `libpq` — donc vers des garanties **plus faibles**.
  Le jour de cette montée de version, écrire `sslmode=verify-full` explicitement conserve
  le comportement actuel. L'avertissement au démarrage est normal, pas une erreur.

**Une chaîne qui a transité par un canal non sûr — conversation, capture d'écran, ticket —
est compromise : elle se remplace.** Console Neon → Roles → `neondb_owner` → Reset
password, puis mise à jour de la variable sur Vercel **et redéploiement**, faute de quoi le
déploiement en cours garde l'ancienne valeur.

### Où vit la chaîne de connexion

- **Jamais dans git.** `.env` et `.env.*` sont déjà ignorés.
- En local : `DATABASE_URL` dans un `.env` à la racine.
- Sur Vercel : variable d'environnement `DATABASE_URL` du projet.

L'intégration Neon pour Vercel synchronise cette variable automatiquement, y compris pour
les déploiements de prévisualisation. Facultatif, mais ça évite de la recopier à la main.

---

## Base de développement locale

Procédure éprouvée le 19 août 2026. Postgres 18 en conteneur, même majeure que le
projet Neon, sur le port 55432 pour ne pas heurter une installation existante.

```sh
podman run -d --name lueur-pg \
  -e POSTGRES_PASSWORD=lueur -e POSTGRES_DB=lueur \
  -p 55432:5432 docker.io/library/postgres:18-alpine

export DATABASE_URL="postgresql://postgres:lueur@localhost:55432/lueur"
npm run migrate
```

`npm run migrate` dit ce qu'il a appliqué (`Schema migre de v0 a v1.`), ne réapplique
rien au second passage, et **sort en code 1** si `DATABASE_URL` manque ou si une
migration échoue. Un échec de migration ne doit jamais passer inaperçu.

### La purge du contenu partagé

`npm run purge` supprime les entrées partagées de plus de 90 jours et les réponses qui
y sont attachées. Elle ne touche **ni les comptes, ni le journal local, ni la trace des
signaux** — `crisis_flags` et `reports` survivent volontairement à leur cible, sinon la
purge effacerait du compteur de saturation ce qui n'a jamais été relu (D-005).

Elle affiche ce qu'elle a supprimé, et sort en code 1 sur échec :

```sh
DATABASE_URL="…" npm run purge
# Purge a 90 jours : 3 entree(s) et 5 reponse(s) supprimees. Aucun compte touche.
```

**Rien ne la déclenche automatiquement à ce jour.** La brancher sur une tâche planifiée
(cron Vercel) modifie le déploiement de production : c'est une décision à prendre, pas un
effet de bord d'un commit. À trancher avant l'ouverture — d'ici là elle se joue à la main.

### Les tests qui parlent à une vraie base

Les tests d'intégration sont ignorés tant que `TEST_DATABASE_URL` n'est pas défini —
la suite reste donc verte sans base, en CI comme en local :

```sh
TEST_DATABASE_URL="postgresql://postgres:lueur@localhost:55432/lueur" npm test
```

**Chaque fichier de test supprime et recrée son propre schéma** (`test_migrations`,
`test_comptes`, `test_profil_routes`…). Vitest exécute les fichiers en parallèle : deux
specs qui partageraient un schéma se couperaient l'herbe sous le pied, et l'échec
ressemblerait à un bug du code testé. Ne jamais leur passer une base qui contient quelque
chose : ni Neon, ni quoi que ce soit de partagé.

Pièges rencontrés : le client `psql` seul ne suffit pas, il faut un serveur ; et
`podman machine start` peut prendre une minute avant que `podman run` réponde.

---

## Outil de modération

**Adresse** : `/api/moderation` sur le domaine de production. Pas de lien depuis
l'application, pas de mention : un visiteur sans le rôle reçoit un `404`, pas un `403` —
rien à gagner à confirmer que l'outil est là.

**Il n'y a pas de mot de passe.** L'accès tient au compte : une session ouverte par le code
de récupération habituel, plus le rôle `moderation` posé en base. Le mécanisme existe déjà,
il se révoque compte par compte, et il n'ajoute aucun secret à conserver.

### Donner le rôle à quelqu'un

La personne crée un compte dans l'application, note son code, et communique **le préfixe
seul** — la partie entre `lueur-` et les six mots. Le préfixe est public et indexé par
construction ; les six mots ne se transmettent jamais.

```sh
DATABASE_URL="…" psql "$DATABASE_URL" -c \
  "update accounts set role = 'moderation' where recovery_prefix = 'le-prefixe';"
```

Retirer le rôle se fait de la même façon avec `'membre'`. Pour couper l'accès
immédiatement, supprimer aussi ses sessions :

```sh
psql "$DATABASE_URL" -c \
  "delete from sessions where account_id = (select id from accounts where recovery_prefix = 'le-prefixe');"
```

**Il n'existe aucune interface pour cette opération, et c'est volontaire** : une interface
qui donne les droits de modération est une cible ; une ligne de SQL jouée depuis un poste
ne l'est pas.

---

## État de la mise en ligne, au 20 août 2026

- **Production** : <https://lueur-seven.vercel.app/>, alimentée par `main` = `a670094`.
  Paquet servi vérifié identique au `npm run build` local — jusqu'à l'empreinte de l'icône
  PWA.
- **Base Neon**, région Francfort (D-002), schéma en **v7**. Vérifié le 20 août 2026 en
  enregistrant puis en relisant un consentement réel en ligne ; les migrations
  s'appliquant en séquence, cette preuve vaut pour les précédentes.
- **Le chemin du cercle a été joué contre la production** le 20 août 2026 : partage,
  quota du jour, tag inconnu refusé, flux, filtre par thème, exclusion de ses propres
  entrées, réponse, réponse en double refusée, réponse à sa propre entrée refusée, et
  `reponses: []` sur une réponse encore `en_revue`. Comptes de test supprimés — **sauf un**,
  voir ci-dessous.
- **Deux chemins n'ont volontairement pas été testés en production** : le signal de crise
  côté serveur et le signalement. `crisis_flags` et `reports` survivent délibérément à
  leur cible et à la purge à 90 jours — les éprouver en ligne laisserait des lignes
  orphelines permanentes dans la file de modération.

### Trace du jalon 2, le 19 août 2026

Le parcours complet du jalon 2 a été joué contre la production : création de compte
(`201`, cookie `HttpOnly; Secure; SameSite=Strict`), session reconnue avec cookie et
refusée sans, profil lu à `partage` puis passé à `oreille`, valeur inventée refusée en
`400` sans altérer le profil, **récupération depuis un autre navigateur avec le seul
code — profil compris**, code retapé en majuscules avec espaces accepté, code faux refusé
avec le message unique, suppression en `204`, et code devenu inutilisable ensuite. Les
deux comptes de test ont été supprimés.

### Un compte de sonde à supprimer

Le 20 août 2026, une sonde a créé un compte en production **sans conserver la réponse** :
`curl -o /dev/null` sur `POST /api/comptes`. Ni cookie, ni code de récupération, donc
aucun moyen de le supprimer par l'API. Il ne porte aucun contenu et aucun consentement.

À ce stade il ne devrait exister **aucun compte légitime**. Regarder d'abord :

```sql
select id, recovery_prefix, created_at from accounts order by created_at desc limit 5;
```

puis supprimer la ligne concernée **par son identifiant**, jamais par une condition large :

```sql
delete from accounts where id = '<id>';
```

**La leçon, pour la prochaine sonde** : garder le cookie (`curl -c`) avant tout appel qui
crée quelque chose, sans quoi on ne sait plus défaire ce qu'on vient de faire.

### Le mot de passe Neon est à remplacer

Il a transité par une conversation : il est **compromis**, et un secret compromis se
remplace, il ne se surveille pas (conventions §14). La séquence est : console Neon →
rôle → réinitialisation → mise à jour de `DATABASE_URL` sur Vercel → **redéploiement**,
sans lequel la fonction garde l'ancienne valeur en mémoire.

**Non fait au 20 août 2026.**

Ce qui suit garde la trace de ce qui a coincé, parce que rien de tout ça n'était visible
depuis un poste.

### Le piège TypeScript de la fonction Vercel

**Tous les imports relatifs de `backend/` et `api/` portent une extension `.js`
explicite.** Ce n'est pas un style, c'est une condition de déploiement.

Le constructeur Vercel compile la fonction en lisant le `tsconfig.json` de la **racine**
— qui n'est qu'une solution `references`, sans `compilerOptions`. Il retombe donc sur une
résolution `node16`/`nodenext`, alors que `tsconfig.backend.json` travaille en `bundler`.
Sans extension, la compilation échoue avec des `TS2835` **pendant que `npm run types`
reste vert en local**, et le déploiement sert une fonction cassée : `500
FUNCTION_INVOCATION_FAILED`, sans un mot dans la réponse.

Reproduire l'erreur sans déployer, avant de pousser une modification du backend :

```sh
npx tsc --ignoreConfig --noEmit --module nodenext --moduleResolution nodenext \
  --target es2023 --types node --skipLibCheck --verbatimModuleSyntax api/index.ts
```

Les deux résolutions acceptent l'extension. La retirer ne casserait que la production.

### Ce que le premier déploiement du backend a appris

Mesuré en production le 19 août 2026, juste après la promotion du jalon 2.

- **La PWA est bien la nouvelle** : l'empreinte de l'asset servi
  (`index-CXT94MQ2.js`) est identique à celle du `npm run build` local.
- **`GET /api` rend un 500 `FUNCTION_INVOCATION_FAILED`.** Deux causes possibles, et il a
  fallu les journaux de *build* pour trancher : la compilation de la fonction échouait sur
  des `TS2835` (voir ci-dessus). L'autre cause, à garder en tête pour la prochaine fois,
  est le comportement voulu de `backend/config/env.ts` quand `DATABASE_URL` manque —
  le pool étant construit au niveau du module, l'import lève `LUEUR_CONFIG_MANQUANTE
  DATABASE_URL`. **Les deux se distinguent sans deviner** : une erreur applicative sort en
  JSON (`{"erreur":…}`), un plantage à l'import sort en texte brut avec
  `x-vercel-error: FUNCTION_INVOCATION_FAILED`. Et une variable d'environnement ajoutée
  **après** un déploiement n'y entre pas : il faut redéployer.
- **`GET /api/session` rendait l'`index.html`**, pas du JSON : sous-chemins avalés par la
  réécriture de l'application. D'où la règle `/api/(.*)` ajoutée au-dessus.

### La séquence de mise en service, à rejouer sur tout nouvel environnement

1. **Poser `DATABASE_URL` sur le projet Vercel** (chaîne `-pooler` de Neon), pour
   l'environnement voulu. À ce jour la variable n'existe que sur **Production** : les
   déploiements de prévisualisation de `develop` planteront donc à l'import tant qu'elle
   n'est pas ajoutée sur **Preview**, alors que c'est là qu'il faudrait éprouver le
   backend avant de promouvoir.
2. **Appliquer les migrations sur la base Neon** : `DATABASE_URL="…" npm run migrate`
   depuis un poste. Un backend déployé sur une base sans schéma échoue à la première
   création de compte. La commande dit ce qu'elle applique et sort en code 1 si elle
   échoue.
3. **Redéployer**, puis vérifier dans cet ordre — chaque étape suppose la précédente :

```sh
# 1. La fonction démarre : du JSON, pas du HTML, pas de 500.
curl -i https://lueur-seven.vercel.app/api/session          # -> {"connecte":false}

# 2. Le chemin complet jusqu'a la base, cookie compris.
curl -i -c /tmp/lueur.txt -X POST https://lueur-seven.vercel.app/api/comptes
#    -> 201 et un code « lueur-... » ; l'en-tete set-cookie porte lueur_session

# 3. La session est reconnue avec le cookie, et elle seule.
curl -s -b /tmp/lueur.txt https://lueur-seven.vercel.app/api/session   # -> connecte: true
curl -s https://lueur-seven.vercel.app/api/comptes/profil              # -> 401

# 4. Le profil, lu puis change.
curl -s -b /tmp/lueur.txt https://lueur-seven.vercel.app/api/comptes/profil
curl -s -b /tmp/lueur.txt -X PUT -H 'content-type: application/json' \
  -d '{"profil":"oreille"}' https://lueur-seven.vercel.app/api/comptes/profil

# 5. Nettoyage : le compte de test ne reste pas en base.
curl -i -b /tmp/lueur.txt -X DELETE https://lueur-seven.vercel.app/api/comptes  # -> 204
rm /tmp/lueur.txt
```

Puis le même parcours dans un navigateur, qui est le seul à prouver le reste : créer un
compte depuis les réglages, noter le code, choisir un profil, **le retaper dans une fenêtre
de navigation privée** pour vérifier qu'on retrouve le compte et son profil, et supprimer
le compte. C'est le livrable vérifiable du jalon 2.
