# Charte graphique — Lueur

Écrite le 20 août 2026 après un retour unanime des testeurs — l'interface était jugée
**déprimante et trop simple** — puis reprise le même jour sur la direction visuelle
d'origine : **le bleu de nuit et l'or**. Ce document dit ce qui tient, ce qui ne bougera
pas, et pourquoi — pour que la prochaine personne qui touche à un écran sache ce qu'elle a
le droit de déplacer.

Il ne prime pas sur `DECISIONS.md` (voir **D-009**), et il ne remet en cause aucune règle
de conception du `CLAUDE.md` : ni émoji, ni dégradé linéaire, ni couleur qui dramatise.

---

## 1. Le diagnostic, avant les couleurs

« Déprimant » n'était pas un jugement sur la sobriété. La sobriété est un choix tenu : le
public est vulnérable, on ne fait pas la fête sur son écran. Ce qui manquait était ailleurs.

1. **L'écran n'avait pas de source.** Un fond clair uniforme, des cartes blanches : deux
   valeurs voisines, aucune lumière, rien qui vienne d'un endroit.
2. **La marque et l'action étaient deux couleurs différentes.** L'ambre était le logo, le
   sarcelle était les boutons. Résultat : **rien de ce qu'on touchait ne ressemblait au
   produit.** C'est le vrai défaut, et c'est celui qui rendait l'écran anonyme.
3. **Tout avait la même voix.** Une seule famille typographique, une échelle plate : une
   page se lisait comme un formulaire, quelle que soit sa couleur.
4. **Le nom ne pouvait pas fonctionner.** *Lueur* est l'image d'une petite lumière qui
   reste allumée. Sur du sable clair, un point d'ambre est une tache — pas une lumière.

---

## 2. La marque

Le logo est **un point de lumière entouré de trois arcs** (`src/components/Logo.tsx`) :

- le point **or** est la lueur — toi, ce qui reste allumé ;
- les trois arcs **lavande** sont le cercle : des présences **distinctes**, séparées par
  des vides ;
- l'anneau n'est **jamais fermé** : on y entre et on en sort, personne n'y est enfermé.
  L'ouverture est en bas, du côté par où l'on arrive.

Trois arcs et non un anneau continu : un cercle plein se lit comme une cible ou un
indicateur de chargement. Trois présences se lisent comme des gens.

**Les deux couleurs du logo sont celles de l'interface**, et dans le même rôle : l'or est
ce qu'on touche, la lavande est ce qui vient des autres. Le logo dit donc la même chose
que le reste de l'écran, ce qui n'était pas le cas quand les arcs prenaient la couleur de
l'action.

### Ce qui a été écarté, et pourquoi

Les images fortes du Bénin — symboles vodun, cauris, motifs des appliqués d'Abomey — ont
été écartées **délibérément**. Elles sont belles et elles sont d'ici, et c'est exactement
le problème : elles portent une appartenance religieuse ou régionale que le produit n'a pas
à attribuer à quelqu'un qui l'ouvre un mauvais soir. Une lampe dans le noir ne demande
l'adhésion de personne.

---

## 3. Les couleurs

**Un seul thème** (D-009). Deux familles, deux rôles à ne jamais mélanger.

| Rôle | Jeton | Valeur |
|---|---|---|
| Fond | `--lueur-background` | `#14162B` |
| Fond profond (voile modal) | `--lueur-background-deep` | `#0D0E1F` |
| Surface | `--lueur-surface` | `#1B1E3B` |
| Surface secondaire | `--lueur-surface-soft` | `#232748` |
| Bordure | `--lueur-border` | `#2C3057` |
| Texte | `--lueur-text` | `#F2EFE9` |
| Texte adouci | `--lueur-text-soft` | `#8E8FA8` |
| **Lumière et action** | `--lueur-glow` / `--lueur-accent` | `#E8B96A` |
| Texte sur action | `--lueur-accent-text` | `#1B1E3B` |
| **Les autres** | `--lueur-calm` | `#9B93C9` |
| Garde-fou | `--lueur-danger` | `#E8846A` |

- **L'or est à la fois la marque et l'action, et c'est le sujet** : ce qu'on touche est ce
  qui éclaire. Sur le fond de nuit il tient 9,8:1 en texte, ce qui lui permet enfin de
  servir des deux côtés — sur fond clair il fallait une seconde valeur assombrie.
- **La lavande n'est jamais une action.** Elle porte le cercle, les thèmes, les citations,
  tout ce qui n'est pas soi. Un bouton lavande se confondrait avec une présence.
- **La terre cuite est réservée au garde-fou**, et elle n'est pas rouge : ce panneau
  propose une aide, il ne signale pas une panne. Un rouge d'erreur se lirait comme un
  rejet, ce que la règle de conception interdit explicitement.

**Le fond est un bleu, pas un noir.** Le noir pur est un écran éteint ; la nuit a une
couleur. C'est ce qui sépare « sombre » de « éteint ».

**La lueur d'ambiance.** Un halo radial très faible, en haut de la page (`body::before`),
donne une source à l'écran — la même idée que le logo, à l'échelle de la page. Radial, et
non linéaire : la charte exclut le dégradé linéaire, pas une source de lumière ponctuelle,
qui est précisément le sujet du nom.

Contrastes vérifiés au-dessus de 4,5:1 pour tout texte. `--lueur-text-soft` est le
plancher du secondaire (5,1:1 sur une surface) et ne descend pas plus bas.

---

## 4. Ce qui n'a pas changé, et ne changera pas

**L'échelle d'humeur reste monochrome.** La tentation, à chaque refonte, est de faire
varier l'intensité de l'or du premier au cinquième niveau — ou la hauteur des barres, ce
qui revient au même avec une autre grandeur. C'est joli, et c'est précisément ce que le
composant s'interdit depuis le premier jour : une échelle ordonnée fait du peu de lumière
la mauvaise réponse. **Une journée lourde est une information, pas une faute.** Le rond de
sélection est identique pour les cinq niveaux : il marque le choix, il ne note pas la
journée.

**Rien ne clignote, rien ne célèbre.** Deux animations dans tout le produit, et aucune ne
signale quoi que ce soit. La respiration de la lueur, à 3,2 s — plus lent qu'une
respiration au repos, ce qui la rend calmante plutôt qu'attentionnelle. Une pulsation
rapide serait une alerte. Et **l'allumage** au lancement, qui ne joue qu'une fois. Sous
`prefers-reduced-motion`, la lueur reste allumée à pleine lumière et l'allumage montre une
marque déjà posée : une lueur figée à mi-course serait un bug, pas un réglage respecté.

Le compte est passé de une à deux le 21 août 2026, ce qui contredit une ligne que cette
section annonçait comme immuable. Le raisonnement est en D-010 ; la règle qui tenait
vraiment, elle, n'a pas bougé — **aucun mouvement ne récompense ni ne réclame**.

**La série ne punit jamais.** Elle s'affiche à partir de deux jours et disparaît sans
bruit ; elle ne retombe pas à zéro sous les yeux de quelqu'un qui revient après une
mauvaise semaine (`src/utils/streak.ts`).

**Aucun dégradé linéaire. Aucun émoji.** Les trois seules icônes du produit sont dessinées
à la main dans `src/components/icons.tsx` — une dépendance d'icônes se paierait en octets
sur la zone cible. Elles sont **toujours accompagnées du texte qui dit la même chose** : un
cadenas, un combiné et un bouclier n'ont rien d'universel.

**Les états ne se distinguent jamais par la seule couleur.** L'onglet actif porte un trait,
l'option choisie porte un rond plein, la ressource ouverte le dit en toutes lettres. Une
différence de teinte seule disparaît pour une part des daltoniens et sur un écran usé — et
une partie du parc visé est un parc d'écrans usés.

---

## 5. Composants

- **Carte** — surface plus claire que le fond, bordure d'un bleu à peine plus clair. Aucune
  ombre : sur un fond de nuit elle ne se verrait pas. Son titre porte un **point d'or**, le
  logo répété à l'échelle du détail.
- **Carte de garde-fou** (`tone="crise"`) — terre cuite, fond à peine teinté, et un
  bouclier dans une pastille. L'icône ne remplace aucun mot.
- **Bouton** — 46 px minimum. Le bouton discret garde **un fond et une bordure** : un
  bouton fantôme ne se voit pas comme un bouton quand on cherche vite, et la moitié des
  actions du produit sont discrètes.
- **Bouton d'appel** — or plein, 52 px, icône de combiné, pleine largeur. C'est la seule
  action de l'écran d'aide, et elle est composée en tremblant : un lien discret oblige à
  viser.
- **Pastille** (`Pill`) — une information courte, **jamais une action**. Or pour ce qui te
  concerne, lavande pour ce qui vient des autres. Rien de cliquable ne prend cette forme.
- **Interrupteur à deux positions** (`.segmented`) — garder pour soi / partager. Deux
  boutons visuellement égaux, jamais une case à cocher : une case non cochée ferait du
  partage l'exception, une case cochée publierait ce qu'on croyait garder.
- **Champ de saisie** — plus **sombre** que la carte qui le porte. Sur fond de nuit, une
  zone de saisie plus claire se lit comme du texte déjà écrit.
- **Ouverture** (`.hero`) — la lueur, le nom, une phrase, la promesse d'anonymat. **Réservée
  au premier lancement.** Une marque répétée en grand à chaque écran est une marque qui ne
  fait pas confiance à son produit.
- **Allumage** (`.splash`) — le voile de lancement : le point d'or, puis les trois présences
  qui glissent d'un tiers de tour exact et se posent, puis le nom. 1,05 s, puis 0,4 s
  d'effacement. Les arcs **glissent et s'arrêtent**, ils ne tournent pas : un anneau qui
  tourne est un indicateur de chargement, ce que la marque s'interdit. Il n'attend rien —
  l'application est prête derrière lui.

---

## 6. Typographie

**Deux voix, aucune fonte réseau.** Une police chargée se paierait en données mobiles à
chaque première ouverture, sur la zone cible, pour quelques titres.

- **Titres** — serif du système : `Iowan Old Style`, `Palatino Linotype`, `Palatino`,
  `Georgia`, puis `serif`. Présente sur iOS, Windows et la plupart des Android ; ailleurs,
  la serif par défaut prend le relais et le contrat visuel tient.
- **Corps** — `system-ui`.

C'est ce qui répond le plus directement au « trop simple » : une page dont tous les mots
ont la même voix se lit comme un formulaire, quelle que soit sa couleur. **Et ça ne coûte
aucun octet** — les deux familles sont déjà sur l'appareil.

| Usage | Famille | Taille | Poids |
|---|---|---|---|
| Titre d'écran (`h1`) | serif | 1,9 rem | 400 |
| Titre de carte (`h2`) | serif | 1,3 rem | 400 |
| Sous-titre (`h3`) | serif | 1,05 rem | 600 |
| Question de journal | serif italique | 1,05 rem | 400 |
| Corps | sans | 1 rem / 1,6 | 400 |
| Pastille, métadonnée | sans | 0,78–0,9 rem | 400–600 |

**Graisse 400 sur les grands titres** : une serif de texte grossie n'a pas besoin de gras
pour dominer, et le gras lui donnerait un ton d'annonce.

`text-wrap: balance` sur les titres, `pretty` sur les paragraphes.

---

## 7. Icônes de l'application

Produites par `node scripts/generate-icons.mjs`, jamais dessinées à la main : c'est ce qui
permet de changer la charte sans rouvrir un éditeur d'image. **Le script reprend les trois
jetons du thème** — fond, or, lavande — parce qu'une icône dérivée de la charte est une
icône qu'on oublie de mettre à jour.

Le dessin tient dans la zone sûre des icônes *maskable* : rayon maximal 0,33 du côté, la
coupe la plus agressive commençant à 0,40. Échantillonnage trois fois par axe, sans quoi
les arcs seraient crénelés.

**La barre d'état porte une seule couleur** (`index.html`), le bleu de nuit du fond. Il n'y
a plus qu'un thème : deux valeurs conditionnelles décriraient un mode qui n'existe pas.

---

## 8. Coût

La refonte ajoute **1,06 ko compressés** au paquet — 84,09 → 85,15 ko, dont 0,54 ko de JS
et 0,52 ko de CSS. Ce sont des jetons, trois SVG de dix lignes et deux composants. Aucune
image, aucune police, aucune dépendance.

L'allumage en ajoute **0,55 ko** — 85,15 → 85,70 ko (82,40 de JS, 3,30 de CSS), le 21 août
2026. Il réutilise le logo au lieu de le redessiner, et son tiers de tour vient de la même
constante que le dessin : c'est ce qui fait tenir la fonctionnalité en un composant et
quatre `@keyframes`.

La taille du paquet est une métrique produit sur la zone cible, et une refonte graphique
n'est pas une raison de l'oublier.
