# Décisions d'architecture — Lueur

Journal des décisions structurantes, la plus récente en haut. Chaque entrée dit ce qui a
été décidé, pourquoi, ce que ça coûte, et ce qui reste ouvert.

Une décision consignée ici prime sur le cahier des charges v1.0 quand les deux divergent.

---

## D-003 — Six mots, et la liste BIP39 francaise figee dans le depot

**Date** : 19 août 2026 · **Statut** : retenue

### Décision

Le code de récupération tire **six mots**, pas cinq, de la **liste BIP39 française
officielle**, recopiée telle quelle dans un fichier versionné du dépôt — pas une
dépendance npm.

### Pourquoi six et non « cinq à six »

Une liste de 2048 mots porte exactement 11 bits par mot. Cinq mots donnent 55 bits, sous
le plancher de 60 bits exigé par le §2.3 de la revue ; six en donnent 66. « 5 à 6 mots »
et « au moins 60 bits » étaient donc contradictoires dans les trois documents qui les
citaient : seul six satisfait l'exigence, et la fourchette est supprimée.

### Pourquoi un fichier figé plutôt qu'une dépendance

**La liste fait partie du format de données persisté.** Chaque code déjà remis à quelqu'un
n'a de sens que pour la liste exacte qui l'a produit. Une montée de version qui corrige
une graphie ou réordonne un mot invalide silencieusement des codes en circulation, sans
aucun moyen de correction à distance — exactement le problème d'une migration déjà livrée.

Recopiée dans le dépôt, la liste ne bouge que dans un diff qu'on relit. Un test épingle sa
longueur et son empreinte : le jour où quelqu'un la touche, la CI le dit.

### Ce que ça implique à l'écriture du code

- **La saisie est normalisée avant recherche** : minuscules, espaces multiples réduits,
  et accents retirés en NFKD. Un code se retape à la main sur un clavier Android, souvent
  dans un mauvais moment ; refuser « ecrire » pour « écrire » serait un échec évitable.
  La normalisation est sans risque, les mots BIP39 restant distincts sur leurs quatre
  premières lettres.
- **Aucune validation mot à mot côté client.** Distinguer « ce mot n'existe pas » de « ce
  code est faux » redonne à l'attaquant l'indice que le message d'échec unique lui retire.
- La liste vit dans `backend/` seul tant qu'elle n'a qu'un appelant.

### Ce qui reste ouvert

Le nombre exact de mots accentués dans la liste française officielle est à constater en la
récupérant, pas à supposer. Il ne change pas la décision — la normalisation les absorbe —
mais il se vérifie avant d'écrire le générateur.

---

## D-002 — Postgres chez Neon, et le backend à côté

**Date** : 19 août 2026 · **Statut** : retenue · **Décideur** : Ednord

### Décision

La base du jalon 2 est un **Postgres Neon en région Francfort** (`aws-eu-central-1`), la
plus proche du Bénin que Neon propose. **Le backend est hébergé dans la même région**, et
cette seconde moitié n'est pas une préférence : elle fait partie de la décision.

### Pourquoi, et ce que ça renverse

Les §4.4 et §7.4 de la revue penchaient vers le VPS existant. Deux éléments non pesés
alors renversent l'arbitrage :

1. **Le « VPS existant » est, sauf erreur, une infrastructure Sprintalys.** La revue le
   mentionne sans le nommer ; le rapprochement avec l'infrastructure de l'entreprise est
   une déduction, pas une vérification. Si elle est juste, faire vivre la base d'un projet
   qui s'est explicitement déclaré personnel sur l'infrastructure de l'entreprise
   réintroduit le couplage qu'on venait de retirer. **Si le VPS s'avère être un serveur
   personnel, cet argument tombe et la décision se rouvre** — le point 2 ne suffit pas
   seul à préférer Neon.
2. **D-001 vide le chemin quotidien de tout appel serveur.** Check-in, journal, tableau
   d'humeur : tout est local. Le serveur n'est sollicité qu'à la création de compte, à la
   récupération, et au partage vers le cercle. Le démarrage à froid ne se paie donc jamais
   sur un geste courant.

### Ce que ça coûte, à assumer explicitement

Le point 2 se retourne en partie : moins d'appels signifie une base qui dort presque
toujours, donc **presque chaque requête serveur paie le réveil** — 300 à 800 ms, jusqu'à
1 s avant la première réponse, en plus de la latence Cotonou-Francfort. Et ces requêtes
sont les moments chargés : partager une entrée, récupérer un compte perdu.

C'est tenable parce qu'aucun de ces gestes n'est à la milliseconde et que tous sont
délibérés — mais l'interface doit montrer une attente honnête, jamais un succès affiché
avant confirmation du serveur.

La veille après cinq minutes **n'est pas désactivable sur le tier gratuit**. La lever est
la première dépense à envisager si l'attente se révèle pénible en test réel.

### La combinaison formellement écartée

**Backend sur le VPS et base chez Neon.** C'est le pire des deux : l'aller-retour réseau
sur chaque requête *plus* le démarrage à froid. Neon recommande lui-même de co-localiser
application et base. Si le backend devait finalement vivre sur le VPS, alors la base y
retourne aussi et cette décision se rouvre.

### Ce qui reste ouvert

L'hébergeur du backend en région Francfort n'est pas choisi. Il l'est avant le premier
déploiement, pas avant la première ligne de code : le jalon 2 se développe contre un
Postgres local.

---

## D-001 — Le journal et l'humeur restent sur l'appareil

**Date** : 15 août 2026 · **Statut** : retenue · **Décideur** : Ednord

### Décision

Seul le contenu **explicitement partagé** dans le cercle transite par le serveur. Le
check-in d'humeur, l'historique et le journal privé sont stockés en IndexedDB sur
l'appareil et ne sont jamais envoyés.

C'est le « niveau 2 » de l'arbitrage posé lors de la revue du cahier des charges
(voir [REVUE_CAHIER_DES_CHARGES.md](REVUE_CAHIER_DES_CHARGES.md)).

### Pourquoi

Le Code du numérique béninois qualifie les données de santé de données sensibles
(art. 394) et les soumet à autorisation préalable de l'APDP, avec un délai d'instruction
annoncé de 45 jours (détail en §7.5 de la revue). Sortir le journal et l'humeur du serveur
retire du périmètre l'essentiel des données sensibles : il ne reste que du contenu que la
personne a délibérément choisi de publier, court, en quota, et purgé.

Trois bénéfices s'ajoutent, indépendants du motif juridique :

- **Offline-first**, qui est de toute façon nécessaire sur la zone cible (connectivité
  intermittente, données mobiles payées au volume).
- **Coût serveur** réduit à presque rien.
- **Crédibilité de la promesse d'anonymat** : « ton journal ne quitte jamais ton
  téléphone » est vérifiable, « on le stocke mais on est prudents » ne l'est pas.

### Répartition des données

| Sur l'appareil (IndexedDB) | Sur le serveur |
|---|---|
| Check-ins d'humeur et historique complet | Compte (identifiant, empreinte du code de récupération, type de profil) |
| Journal privé (contenu, prompts utilisés, horodatage) | Entrées explicitement partagées au cercle |
| Brouillons | Réponses de soutien |
| Préférences de notification locales | Signalements, drapeaux de crise, abonnements push |

### Ce que ça coûte, à assumer explicitement

1. **Le code de récupération ne récupère plus le journal.** Il ne rend que le compte et
   l'historique du cercle. Changer de téléphone = perdre son journal et ses courbes
   d'humeur. À écrire noir sur blanc dans l'app, au même endroit que l'avertissement sur
   la perte du code (§12.2 du cahier des charges), et non dans les CGU.
2. **Pas de synchronisation multi-appareil.** Assumé pour le MVP.
3. **Le tableau de bord d'humeur (§7.6) devient purement local.** Aucune statistique
   agrégée n'est possible côté serveur — ce qui est cohérent avec le hors-scope du §4.

### Le piège iOS, à traiter dès la première ligne de code

**Vérifié le 15 août 2026.** WebKit supprime l'intégralité du stockage inscriptible par
script — IndexedDB, localStorage, sessionStorage, enregistrements et cache du service
worker — après **sept jours d'utilisation de Safari sans interaction de l'utilisateur avec
le site**. Le compteur est remis à zéro à chaque visite. Les **web apps ajoutées à l'écran
d'accueil sont explicitement exemptées** de cette suppression.

Scénario d'échec : une personne consulte Lueur dans Safari sans l'installer, traverse une
mauvaise semaine et n'ouvre pas l'app pendant sept jours. Son journal entier et tout son
historique d'humeur sont effacés par le navigateur. **Ce n'est pas un cas limite, c'est le
cas nominal du produit** : ne pas ouvrir l'app pendant une semaine difficile est
exactement le comportement attendu du public visé. Et iOS représente 18,95 % des mobiles
au Bénin (§7.3 de la revue).

Conséquences pour la conception :

- **L'ajout à l'écran d'accueil passe de confort à condition de survie des données** sur
  iOS. L'onboarding d'installation n'est plus un détail de phase 4 : il devient central,
  et doit expliquer honnêtement pourquoi (« sinon ton navigateur peut effacer ton journal
  après une semaine sans ouverture »).
- **Détecter le mode d'affichage** (`display-mode: standalone`) et afficher un
  avertissement persistant tant qu'une app iOS n'est pas installée.
- Le même geste conditionne le Web Push sur iOS (§7.2 de la revue). Les deux sujets se
  traitent donc ensemble, dans le même écran.
- Sur Android/Chrome, demander `navigator.storage.persist()` pour obtenir un stockage
  persistant. Ce mécanisme n'est pas honoré de la même façon par Safari : il ne dispense
  pas de l'installation.

### Points ouverts

- **Export du journal.** Nécessaire comme filet de sécurité, mais crée une copie en clair
  hors de l'app. À trancher : format, et faut-il avertir.
- **Sauvegarde chiffrée côté serveur** — piste pour une v2, pas pour le MVP : stocker un
  blob chiffré par une clé dérivée du code de récupération, illisible par le serveur.
  Réglerait la perte de données et le multi-appareil sans remettre de données sensibles
  lisibles côté serveur. Complexité cryptographique réelle, et perte du code = perte
  définitive.
- **Le modèle de données du §6 du cahier des charges doit être réécrit** : `mood_entries`
  et les entrées privées de `journal_entries` sortent de Postgres. Les incohérences déjà
  relevées en §3 de la revue (statut de publication manquant, `crisis_flags` incapable de
  viser une réponse, table d'abonnements push absente) restent à corriger sur la partie
  qui demeure côté serveur.
- **Impact sur le risque « code de récupération énumérable »** (§2.3 de la revue) : la
  gravité baisse — un code deviné ne donne plus accès au journal intime — mais ne
  disparaît pas, puisqu'il ouvre le compte et l'historique partagé. L'exigence d'entropie
  reste.

### Action en cours

- **Courrier à l'APDP** : rédigé par Ednord le lundi 17 août 2026. Objet : décrire le
  traitement et demander quel régime s'applique — déclaration ou autorisation préalable.
  Poser la question n'engage pas. Le développement n'est pas suspendu à la réponse ;
  seule l'ouverture publique l'est.
