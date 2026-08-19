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

---

## Connu, mais volontairement absent

### Ligne 7344 — ABMS

- **Horaires annoncés** : du lundi au vendredi 9 h – 21 h, le samedi 9 h – 17 h.
- **Gratuité annoncée** : depuis MTN et Moov. **Celtiis : inconnu.**
- **Composé** : non. **C'est la seule raison de son absence.**

Elle entre dans `src/data/help-resources.ts` le jour où elle est composée, pas avant. La
question de Celtiis se tranche au même moment : quelqu'un sans crédit qui compose un numéro
qu'il croit gratuit et qui échoue vit un second abandon, et l'écran doit alors le dire.

À noter pour la conception : **cette ligne est fermée le dimanche et après 21 h**,
c'est-à-dire aux heures où le garde-fou de crise sert le plus. C'est ce qui justifie
l'affichage de l'état de chaque ressource plutôt qu'une liste de numéros.

---

## Comment l'application s'en sert

- `src/data/help-resources.ts` — la liste, avec les horaires et ce qu'on trouve au bout du
  fil.
- `src/utils/opening-hours.ts` — l'état d'ouverture, calculé **dans le fuseau de la
  structure** (`Africa/Porto-Novo`) et non dans celui de l'appareil. Une personne qui ouvre
  l'application depuis Paris à 21 h 30 verrait « fermé » alors qu'il est 20 h 30 à Cotonou.
- `src/components/HelpResources.tsx` — l'affichage, partagé entre l'écran d'aide et le
  garde-fou de crise à venir. Une seule implémentation, pour que le pire moment ne tombe
  pas sur la version qu'on a oublié de mettre à jour.

L'écran est accessible en permanence depuis les réglages, sans compte et sans passer par le
cercle.
