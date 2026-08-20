# Ressource d'aide — provenance et vérification

Ce document existe parce qu'un numéro affiché dans Lueur est composé par quelqu'un au pire
moment de sa journée. Il consigne **ce qui a été vérifié, par qui, et quand** — pas ce qui
est prévu.

La règle du dépôt, rappelée : **aucun numéro n'entre dans l'application avant d'avoir été
obtenu auprès de la structure et réellement composé, de jour comme de nuit.** Un numéro qui
sonne dans le vide à 3 h du matin confirme l'abandon au lieu de le rompre (revue §2.1).

**Jamais le 117** : c'est la Police Républicaine, pas une ligne d'écoute.

---

## Affiché dans l'application

### Urgences psychiatriques — CNHU de Cotonou

- **Numéros** : `01 55 01 44 07` et `01 40 61 28 62` (indicatif +229).
- **Horaires annoncés** : 24 h/24, 7 j/7.
- **Composé** : le 19 août 2026 par Ednord, les deux numéros. **Ça décroche.**
- **Affiché depuis** : le 19 août 2026.

**Ce qui reste à faire sur cette ressource :**

- [ ] **Un appel de nuit.** L'appel de vérification a eu lieu en journée. Une ligne
      annoncée 24 h/24 se prouve la nuit, pas le jour — c'est la nuit que l'écran l'affichera
      comme seule ressource ouverte.
- [ ] **Le courriel à la structure** : demander l'autorisation d'afficher les numéros,
      confirmer les horaires réels, et surtout **que les équipes soient prévenues** qu'une
      application peut leur envoyer des appels. Prévu avant le lancement du vendredi
      21 août 2026.

### Ligne 7344 — ABMS

- **Numéro** : `7344`, numéro court.
- **Horaires annoncés** : du lundi au vendredi 9 h – 21 h, le samedi 9 h – 17 h.
- **Composé** : le 19 août 2026 par Ednord. **Ça décroche.**
- **Affiché depuis** : le 19 août 2026.

**Ce qui reste à faire sur cette ressource :**

- [ ] **La gratuité depuis Celtiis.** Annoncée depuis MTN et Moov, inconnue ailleurs. En
      attendant, l'écran annonce ce qui est vérifié et prévient pour le reste : « Depuis un
      autre réseau, il peut être payant. » Quelqu'un sans crédit qui compose un numéro qu'il
      croit gratuit et qui échoue vit un second abandon.
- [ ] **Le courriel à la structure**, comme pour le CNHU : autorisation d'afficher, et
      équipes prévenues.

À noter pour la conception : **cette ligne est fermée le dimanche et après 21 h**,
c'est-à-dire aux heures où le garde-fou de crise sert le plus. C'est ce qui justifie
l'affichage de l'état de chaque ressource plutôt qu'une liste de numéros — et c'est pourquoi
la ressource permanente est listée en premier.

---

## Comment l'application s'en sert

- `src/data/help-resources.ts` — la liste, avec les horaires et ce qu'on trouve au bout du
  fil.
- `src/utils/opening-hours.ts` — l'état d'ouverture, calculé **dans le fuseau de la
  structure** (`Africa/Porto-Novo`) et non dans celui de l'appareil. Une personne qui ouvre
  l'application depuis Paris à 21 h 30 verrait « fermé » alors qu'il est 20 h 30 à Cotonou.
- `src/components/HelpResources.tsx` — l'affichage, partagé par **trois** appelants : l'écran
  d'aide permanent, le garde-fou au moment de partager une entrée, et le même garde-fou au
  moment de répondre à quelqu'un. Une seule implémentation, pour que le pire moment ne
  tombe pas sur la version qu'on a oublié de mettre à jour.

Le garde-fou **existe et tourne sur l'appareil** depuis le 20 août 2026 : il affiche cette
liste sans rien envoyer au serveur (D-007), donc elle reste visible hors ligne. Le bouton
d'appel est or plein, pleine largeur, 52 px de haut — c'est la seule action de l'écran, et
elle est composée en tremblant.

L'écran est accessible en permanence depuis les réglages, sans compte et sans passer par le
cercle.
