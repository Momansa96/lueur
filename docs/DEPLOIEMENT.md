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
3. Récupérer la chaîne de connexion. Neon en propose deux : prendre **celle qui contient
   `-pooler`**. Les fonctions Vercel sont éphémères et nombreuses ; sans pool, elles
   épuisent les connexions Postgres.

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

## État de la mise en ligne, au 19 août 2026

- **Production** : <https://lueur-seven.vercel.app/>, alimentée par `main`, donc par le
  **jalon 1** — l'application locale, sans backend.
- **Projet Neon créé**, région Francfort (D-002).
- Le backend du jalon 2 (`backend/`, exposé par `api/index.ts`) vit sur `develop` : il
  n'atteint la production qu'à la promotion de `develop` vers `main`.

Vérifié le 19 août 2026 : `GET https://lueur-seven.vercel.app/api/session` rend
`index.html`, pas du JSON. C'est cohérent avec une production restée au jalon 1, où le
dossier `api/` n'existe pas — la requête ne trouve aucune fonction et tombe dans la
réécriture vers l'application.

### Les deux points à vérifier au premier déploiement du backend

Ils ne peuvent pas l'être depuis un poste : ils demandent un déploiement réel.

1. **`DATABASE_URL` doit être posée sur le projet Vercel** (chaîne `-pooler` de Neon), et
   les migrations appliquées sur la base Neon — `npm run migrate` avec cette URL. Un
   backend déployé sur une base sans schéma échoue à la première création de compte.
2. **Le routage de `/api/...`.** La réécriture `/(.*) → /index.html` ne s'applique
   qu'après le système de fichiers, donc après les fonctions ; mais `api/index.ts` ne sert
   que `/api`, pas ses sous-chemins. Si `POST /api/comptes` rend l'`index.html` de
   l'application plutôt que du JSON, c'est ce point : il faut alors une réécriture
   `/api/(.*) → /api` **placée avant** celle de l'application. À trancher sur une
   prévisualisation de `develop`, pas en production.
