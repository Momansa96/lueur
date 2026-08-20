# Charte graphique — Lueur

Écrite le 20 août 2026, après un retour unanime des testeurs : l'interface était jugée
**déprimante et trop simple**. Ce document dit ce qui a changé, ce qui n'a pas changé, et
pourquoi — pour que la prochaine personne qui touche à un écran sache ce qu'elle a le droit
de bouger.

Il ne prime pas sur `DECISIONS.md`, et il ne remet en cause aucune règle de conception du
`CLAUDE.md` : ni émoji, ni dégradé linéaire, ni couleur qui dramatise.

---

## 1. Le diagnostic, avant les couleurs

« Déprimant » n'était pas un jugement sur la sobriété. Quatre causes, dans l'ordre de leur
poids :

1. **Le fond était gris.** `#f6f4f1` est un beige désaturé ; les cartes étaient blanches.
   Deux valeurs très proches, aucune chaude : l'écran entier se lisait comme du papier
   administratif.
2. **Rien n'avait de nom.** Aucun logo, aucun mot de marque à l'écran. Une application
   sans identité visuelle ressemble à un formulaire, quel que soit son contenu.
3. **Tout était à la même taille.** `h1` à 1,5 rem, le reste à 1 rem, aucune échelle : une
   page n'avait pas de début.
4. **Une seule couleur, presque jamais utilisée.** Le vert sarcelle n'apparaissait que sur
   les boutons.

**Aucune de ces causes n'est « trop sobre ».** La sobriété est un choix tenu — le public
est vulnérable, on ne fait pas la fête sur son écran. Ce qui manquait, c'est la chaleur et
la hiérarchie.

---

## 2. La marque

Le nom dit déjà l'image : **une lueur**, une petite lumière qui reste allumée quand tout
le reste s'éteint.

Le logo est **un point de lumière entouré de trois arcs** (`src/components/Logo.tsx`) :

- le point ambre est la lueur ;
- les trois arcs sont le cercle — des présences **distinctes**, séparées par des vides ;
- l'anneau n'est **jamais fermé** : on y entre et on en sort, personne n'y est enfermé.
  L'ouverture est en bas, du côté par où l'on arrive.

Trois arcs et non un anneau continu : un cercle plein se lit comme une cible ou un
indicateur de chargement. Trois présences se lisent comme des gens.

### Ce qui a été écarté, et pourquoi

Les images fortes du Bénin — symboles vodun, cauris, motifs des appliqués d'Abomey — ont
été écartées **délibérément**. Elles sont belles et elles sont d'ici, et c'est exactement
le problème : elles portent une appartenance religieuse ou régionale que le produit n'a
pas à attribuer à quelqu'un qui l'ouvre un mauvais soir. Une lampe dans le noir ne demande
l'adhésion de personne.

**Aucune police n'est chargée depuis le réseau.** Elle se paierait en données mobiles à
chaque première ouverture, pour un mot de cinq lettres. L'identité tient à l'espacement,
au poids et au point — pas à une fonte achetée.

---

## 3. Les couleurs

Deux familles, deux rôles à ne jamais mélanger.

| Rôle | Jeton | Clair | Sombre |
|---|---|---|---|
| Fond | `--lueur-background` | `#fbf7f1` | `#14120f` |
| Surface | `--lueur-surface` | `#ffffff` | `#1e1b16` |
| Surface secondaire | `--lueur-surface-soft` | `#f4ede3` | `#262119` |
| Bordure | `--lueur-border` | `#e7dccc` | `#332c22` |
| Texte | `--lueur-text` | `#211d18` | `#f0eae0` |
| Texte adouci | `--lueur-text-soft` | `#5f574c` | `#b0a695` |
| **Action** | `--lueur-accent` | `#14595b` | `#6fbfb4` |
| Texte sur action | `--lueur-accent-text` | `#ffffff` | `#0c2523` |
| **Lumière** | `--lueur-glow` | `#e08a2e` | `#f0a64a` |
| Lumière lisible | `--lueur-glow-text` | `#8a4b10` | `#f0a64a` |

- **`--lueur-accent` est ce sur quoi on appuie.** Contraste garanti avec son texte.
- **`--lueur-glow` est la lumière.** Décorative : le point du logo, la pastille d'un titre,
  l'anneau de focus. Elle ne porte jamais un sens à elle seule, et **jamais de texte** —
  `--lueur-glow-text` existe pour ça, parce que l'ambre vif ne passe pas 4,5:1 sur du
  sable.

**Le noir de la version sombre est chaud** (`#14120f`), pas bleu. C'est la version des
mauvaises nuits : elle ne doit pas être plus froide que l'autre.

Contrastes vérifiés au-dessus de 4,5:1 pour tout texte, dans les deux modes.

---

## 4. Ce qui n'a pas changé, et ne changera pas

**L'échelle d'humeur reste monochrome.** La tentation, en refaisant le design, était de
faire varier l'intensité de l'ambre du premier au cinquième niveau. C'est joli, et c'est
précisément ce que le composant s'interdit depuis le premier jour : une échelle colorée
ordonne les journées, et le peu de lumière devient visiblement la mauvaise réponse. **Une
journée lourde est une information, pas une faute.** Le rond de sélection est le même pour
les cinq niveaux : il marque le choix, il ne note pas la journée.

**Aucun dégradé linéaire.** Aucun émoji — icônes natives de la plateforme, ou rien.

**Rien ne clignote, rien ne célèbre.** Pas d'animation d'entrée, pas de confettis sur une
série. Le produit s'adresse à des gens qui n'ont pas envie qu'on les félicite.

**Les états ne se distinguent jamais par la seule couleur.** L'onglet actif porte un trait,
l'option choisie porte un rond plein, la carte d'avertissement porte un fond *et* une
bordure. Une différence de teinte seule disparaît pour une part des daltoniens et sur un
écran usé — et une partie du parc visé est un parc d'écrans usés.

---

## 5. Composants

- **Carte** — surface blanche, bordure, ombre très basse (`--lueur-shadow`). Aucune
  élévation spectaculaire : on empile des pensées, pas des cartes de jeu. Son titre porte
  une **pastille ambre**, la marque répétée à l'échelle du détail.
- **Bouton** — 46 px de haut minimum. Le bouton discret garde **un fond et une bordure** :
  un bouton fantôme ne se voit pas comme un bouton quand on cherche vite, et la moitié des
  actions du produit sont discrètes.
- **Tag** — pastille arrondie, 44 px de cible tactile quand elle est cliquable, plate et
  sans cible quand elle est en lecture.
- **En-tête** — le nom et le logo, sans aucune action. Il dit où l'on est, et il s'efface.
- **Barre d'onglets** — cinq entrées, l'active marquée par la couleur **et** le trait
  supérieur.

---

## 6. Typographie

Police système (`system-ui`), aucune fonte réseau. L'échelle existe pour qu'un écran ait
un début :

| Usage | Taille | Poids |
|---|---|---|
| Titre d'écran (`h1`) | 1,75 rem | 600 |
| Titre de carte (`h2`) | 1,15 rem | 600 |
| Corps | 1 rem / 1,6 | 400 |
| Métadonnée, indice | 0,85–0,9 rem | 400–500 |

`text-wrap: balance` sur les titres, `pretty` sur les paragraphes : une ligne veuve en bas
d'un paragraphe donne l'impression que la page est mal finie, et ça ne coûte rien.

---

## 7. Icônes de l'application

Produites par `node scripts/generate-icons.mjs`, jamais dessinées à la main : c'est ce qui
permet de changer la charte sans rouvrir un éditeur d'image. Le script dessine la marque —
fond nocturne, point ambre, trois arcs — avec un échantillonnage trois fois par axe, sans
quoi les arcs seraient crénelés.

Le dessin tient dans la zone sûre des icônes *maskable* : rayon maximal 0,33 du côté, la
coupe la plus agressive commençant à 0,40.

**La barre d'état porte deux couleurs** (`index.html`), une par mode. Une seule valeur
sombre encadrerait l'application claire d'un bandeau noir — ce qui la fait paraître encore
plus austère qu'avant.

---

## 8. Coût

La refonte ajoute **0,3 ko compressés** au paquet (77,3 → 77,6 ko) : ce sont des jetons
CSS et un SVG de dix lignes. Aucune image, aucune police, aucune dépendance. La taille du
paquet est une métrique produit sur la zone cible, et une refonte graphique n'est pas une
raison de l'oublier.
