# Actions manuelles — Lueur

Tout ce qui ne se code pas : démarches administratives, contacts humains, décisions et
contenus qu'Ednord produit lui-même.

**Aucune de ces actions ne bloque le développement.** Chacune a une valeur provisoire
codée dans l'application et un marqueur `PROVISOIRE_<SUJET>`. Le job `provisoire` de la CI
liste ces marqueurs sur `develop` sans faire échouer le pipeline, et **échoue sur la
branche de production** tant qu'il en reste un. Le mécanisme est décrit en §2.4 de
[PLAN_DE_DEVELOPPEMENT.md](PLAN_DE_DEVELOPPEMENT.md).

Autrement dit : on code avec du provisoire, on ne livre pas avec.

Mettre à jour la ligne « Fait le » dès qu'une action aboutit, et retirer le marqueur
correspondant dans le même commit.

---

## Tableau de bord

| Réf | Action | Bloque | Statut |
|---|---|---|---|
| A-001 | Courrier APDP | Ouverture publique | Prévu le 17 août 2026 |
| A-002 | Ressource d'aide vérifiée | Livraison du garde-fou | À faire — priorité 1 |
| A-003 | Test réel des numéros | Livraison du garde-fou | Après A-002 |
| A-004 | Liste des tags d'affinité | Livraison du cercle | À faire |
| A-005 | Liste des prompts de journal | Livraison du J1 | À faire |
| A-006 | Liste des motifs de risque | Livraison du garde-fou | À faire |
| A-007 | Textes légaux et disclaimer | Ouverture publique | À faire |
| A-008 | Structure juridique | Dépôt du dossier APDP | À trancher |
| A-009 | Emplacement de la base | Jalon 2 | À trancher |
| A-010 | Nom de domaine | Mise en ligne | À faire |
| A-011 | Noyau d'Oreilles | Ouverture du cercle | Avant lancement restreint |
| A-012 | Règle de saturation de modération | Ouverture publique | À écrire |
| A-013 | Relecture des textes de l'app | Livraison | Continu |

---

## A-001 — Courrier à l'APDP

**Prévu** : lundi 17 août 2026 · **Marqueur** : aucun (hors code)

Décrire le traitement en quelques lignes et demander quel régime s'applique : déclaration
ou autorisation préalable. Poser la question n'engage à rien.

Points à faire figurer, parce qu'ils changent la réponse :

- L'application ne demande ni nom, ni e-mail, ni téléphone.
- **Le journal d'humeur et les entrées privées ne quittent pas l'appareil** (décision
  D-001) ; le serveur ne reçoit que ce que la personne choisit explicitement de partager.
- Le contenu partagé est court, en quota, et purgé au bout de 90 jours.
- Aucune revendication thérapeutique, aucun diagnostic, aucune statistique agrégée.
- Le responsable de traitement envisagé — dépend de A-008.

**Ne bloque pas** le développement, ni le test avec un groupe fermé. **Bloque**
l'ouverture publique.

**Fait le** : —

---

## A-002 — Obtenir une ressource d'aide réelle et vérifiée

**Priorité 1** · **Marqueur** : `PROVISOIRE_RESSOURCE_AIDE`

Les vérifications du 15 août 2026 (§7.1 de la revue) ont établi qu'il n'existe **aucune
ligne nationale d'écoute psychologique au Bénin**, et que les annuaires internationaux
publient à tort le numéro de la police comme ligne de prévention du suicide.

C'est la démarche au délai le plus long et le moins prévisible : la lancer en premier.

**À contacter, dans cet ordre :**

1. **ABMS, ligne verte 7344.** Gratuite, anonyme, confidentielle, téléconseillers formés,
   adultes et adolescents. Périmètre actuel hors santé mentale — c'est précisément l'objet
   de la demande.
2. **Service de psychiatrie du CNHU, Cotonou.**

**Ce qu'il faut obtenir, précisément — « un partenariat » est trop vague :**

- l'autorisation d'afficher leur numéro dans un contexte de détresse psychologique ;
- la confirmation de leurs **horaires réels** et de la gratuité effective sur tous les
  réseaux ;
- **que leurs téléconseillers soient prévenus** qu'ils recevront des appels venant de
  Lueur, et sur quel motif. Afficher un numéro sans prévenir celui qui décroche, c'est
  déverser du volume non préparé sur un service qui n'a pas dit oui ;
- un contact nommé pour signaler un dysfonctionnement.

**Si aucune des deux structures n'accepte** : ne pas contourner. Basculer sur l'option 3
du §7.1 de la revue — afficher une liste de lieux avec horaires réels plus le 112 pour
l'urgence vitale, et reformuler honnêtement la promesse d'escalade du cahier des charges
plutôt que de la maquiller.

**Interdit dans tous les cas** : afficher le 117. C'est la Police Républicaine.

**Fait le** : —

---

## A-003 — Appeler réellement les numéros retenus

**Marqueur** : couvert par `PROVISOIRE_RESSOURCE_AIDE`

Les vérifications faites à ce jour sont documentaires. **Aucun numéro n'a été composé.**

Avant qu'un numéro apparaisse dans l'application : l'appeler, en journée **et de nuit**,
depuis au moins deux opérateurs. Noter qui décroche, en combien de temps, ce qui est
proposé, et si l'appel est effectivement gratuit.

Un numéro qui sonne dans le vide à 3 h du matin est pire qu'un numéro absent : il
transforme un moment de détresse en confirmation d'abandon.

**Fait le** : —

---

## A-004 — Arrêter la liste fermée des tags d'affinité

**Marqueur** : `PROVISOIRE_TAGS`

Liste fermée, pas de texte libre — le texte libre désanonymise. Une quinzaine d'entrées
maximum, formulées en français, sans jargon clinique.

Point de vigilance : un tag trop précis est identifiant dans une petite communauté. Rester
sur des états (« Isolement », « Charge mentale ») et non sur des situations
(« Licenciement à Porto-Novo »).

**Fait le** : —

---

## A-005 — Écrire les prompts de journal

**Marqueur** : `PROVISOIRE_PROMPTS_JOURNAL`

15 à 20 questions de départ. Objectif du cahier des charges : éviter la page blanche
**et** limiter la rumination pure. Une question qui invite à décrire une sensation ou un
fait concret vaut mieux qu'une question qui invite à expliquer pourquoi on va mal.

Aucune ne doit supposer un contexte occidental, un emploi salarié ou un suivi
thérapeutique.

**Fait le** : —

---

## A-006 — Constituer la liste des motifs de risque

**Marqueur** : `PROVISOIRE_MOTS_CLES_RISQUE`

Français, plus l'argot local, plus si possible le fon et le yoruba. Prévoir les
périphrases, pas seulement les mots explicites.

Prévoir aussi les **faux positifs** évidents (« je me tue au travail », paroles de
chanson) : un garde-fou qui se déclenche sans cesse sera contourné par les utilisateurs
comme par toi.

À documenter dans le code pour ce que c'est : un filet à grosses mailles, jamais une
sécurité.

**Fait le** : —

---

## A-007 — Rédiger les textes légaux et le disclaimer

**Marqueur** : `PROVISOIRE_TEXTES_LEGAUX`

CGU, politique de confidentialité, disclaimer permanent. Contraintes issues du cahier des
charges et de la revue :

- Aucune revendication thérapeutique. Vocabulaire autorisé : accompagner, soutenir, mettre
  en lien, aider à traverser.
- **Ne pas annoncer de délai de traitement des signalements.** Décrire ce qui est fait
  (« relus par une personne, aussi vite que possible »), sans chiffre : un délai annoncé
  sur de la détection de crise est un engagement intenable seul, et il expose.
- Dire clairement que le journal reste sur l'appareil, et **ce qui est perdu si l'appareil
  change ou si le code est oublié**.
- Le disclaimer doit être visible à l'inscription et accessible en permanence depuis les
  paramètres — pas seulement dans les CGU.

Ces textes sont versionnés : le consentement enregistre la version acceptée (J6).

**Fait le** : —

---

## A-008 — Trancher la structure juridique

**Bloque** : le dépôt du dossier APDP (A-001)

Qui est le responsable de traitement déclaré ? Une personne physique peut l'être, mais
c'est elle qui porte la responsabilité — sur une application de santé mentale ouverte au
public, le choix d'une structure (association, société) mérite d'être arbitré avant le
dépôt, pas après un incident.

**Fait le** : —

---

## A-009 — Trancher l'emplacement de la base

**Bloque** : le jalon 2 · **Marqueur** : `PROVISOIRE_CONFIG_BASE`

Neon ou Postgres sur le VPS existant. Les éléments sont réunis en §4.4 et §7.4 de la revue
et penchent nettement vers le VPS : aucune région Neon en Afrique, démarrage à froid de
300 à 800 ms, mise en veille après 5 minutes non désactivable sur le tier gratuit — donc
presque chaque session paie le réveil sur une app à faible trafic.

À confirmer avec l'agent `sprintalys-devops` avant d'arrêter l'architecture.

**Fait le** : —

---

## A-010 — Nom de domaine

**Marqueur** : `PROVISOIRE_DOMAINE`

Seul coût réel du projet, de l'ordre de 10 à 15 € par an.

**Fait le** : —

---

## A-011 — Recruter le noyau d'Oreilles

**Bloque** : l'ouverture du cercle

Le cercle vide est le risque produit numéro un (§2.2 de la revue) : une personne qui fait
le pas d'écrire et n'obtient aucune réponse reçoit une confirmation active de son
sentiment d'abandon.

Le recrutement naturel amène des personnes en traversée, pas des Oreilles : le ratio
nécessaire est l'inverse du ratio spontané. Recruter à la main un noyau d'Oreilles
**avant** d'ouvrir le partage, et ne pas ouvrir tant qu'il n'est pas constitué.

**Fait le** : —

---

## A-012 — Écrire la règle de saturation de la modération

**Marqueur** : aucun (document, pas code)

Prévu par le cahier des charges §12.1. Écrire à l'avance, à froid, ce qui se passe si le
volume de signalements dépasse la capacité de relecture : par exemple suspendre les
nouvelles inscriptions plutôt que laisser la file prendre du retard.

Une règle écrite sous pression est une règle qu'on n'applique pas.

**Fait le** : —

---

## A-013 — Relire tous les textes de l'application

**Continu** · **Marqueur** : aucun

Chaque chaîne visible passe par un contrôle de ton :

- aucune revendication thérapeutique ;
- aucune formulation culpabilisante, en particulier autour du streak et des rappels ;
- aucun message de succès affiché avant confirmation réelle de l'écriture ;
- aucun émoji.

**Fait le** : —
