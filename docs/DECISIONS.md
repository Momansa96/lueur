# Décisions d'architecture — Lueur

Journal des décisions structurantes, la plus récente en haut. Chaque entrée dit ce qui a
été décidé, pourquoi, ce que ça coûte, et ce qui reste ouvert.

Une décision consignée ici prime sur le cahier des charges v1.0 quand les deux divergent.

---

## D-010 — L'allumage, et la deuxième animation du produit

**Date** : 21 août 2026 · **Statut** : retenue

Le lancement affiche un **voile plein écran** qui joue la marque : le point d'or s'allume,
les trois présences glissent d'un tiers de tour et se posent autour, le nom arrive. 1,05 s,
puis 0,4 s d'effacement, puis le voile se démonte. `src/components/Splash.tsx`, monté à
côté de l'application dans `main.tsx`.

**Pourquoi.** Ce que le lancement montrait jusqu'ici était un écran vide — le temps de lire
les réglages en IndexedDB — puis l'application d'un coup. Une application qui s'ouvre sur
du vide ne se présente pas : elle est déjà là quand on la regarde. L'ordre de la séquence
est celui de la phrase du produit, la lueur d'abord et le cercle ensuite ; c'est la seule
raison de la faire, et c'est aussi pourquoi elle n'a pas besoin de durer.

**Ce que ça coûte, et l'engagement qu'on rouvre.** 0,55 ko compressés, et une ligne de la
charte qui disait « une seule animation dans tout le produit ». Cette ligne protégeait
quelque chose de réel — **rien ne clignote, rien ne célèbre, rien ne réclame** — et cette
règle-là ne bouge pas : l'allumage ne récompense rien, n'annonce rien et ne se déclenche
sur aucune action. Ce qui change est le compte, pas l'interdit. **Les arcs glissent et
s'arrêtent, ils ne tournent pas** : un anneau qui tourne est un indicateur de chargement,
exactement ce que le dessin de la marque s'interdit depuis le premier jour.

**Ce qu'il ne fait pas.** Il n'attend rien : l'application est prête derrière lui, et il ne
retarde aucune lecture. Il ne joue **qu'au chargement de la page**, jamais entre deux
écrans — une marque qui se rejoue à chaque navigation est une marque qui se met devant son
produit.

**Sous `prefers-reduced-motion`.** La marque apparaît déjà posée et le voile part plus tôt
(0,45 s au lieu de 1,05 s). Le démontage tient à des minuteries et non à la fin des
animations, précisément parce que sous ce réglage aucune animation ne se termine — un voile
plein écran qui reste serait une application morte au démarrage. Deux tests le vérifient,
et tombent si l'une des deux minuteries disparaît.

**Point ouvert.** Le voile est vu à chaque ouverture de la page. Sur un usage quotidien,
1,5 s répétée peut devenir une friction ; c'est une observation à faire pendant le test en
groupe fermé, pas un réglage à deviner maintenant.

## D-009 — La nuit, et un seul thème

**Date** : 20 août 2026 · **Statut** : retenue

L'application n'a **qu'un seul thème** : un bleu de nuit (`#14162B`), l'or comme lumière et
comme action (`#E8B96A`), la lavande pour tout ce qui vient des autres (`#9B93C9`). Le
réglage clair/sombre du système n'est plus consulté, et `color-scheme` est fixé à `dark`.

**Pourquoi la nuit.** Le nom est l'image du produit : une petite lumière qui reste allumée.
Une lueur ne se lit que sur du sombre — un point d'ambre sur du sable est une tache, pas
une lumière. La version claire livrée le matin même montrait un logo dont le sujet ne
pouvait pas fonctionner : c'est ce qu'a pointé le wireframe de référence, et c'est juste.

**Pourquoi un seul.** Servir l'identité à moitié, selon un réglage que la personne n'a pas
posé pour nous, revient à ne pas l'avoir : la moitié des gens ouvriraient une application
qui n'est pas celle qu'on a dessinée. Un thème unique est aussi un thème qu'on peut
réellement vérifier — deux palettes, c'est deux fois les contrastes à tenir, et l'une des
deux finit toujours par prendre du retard.

**Ce que ça coûte, et qu'il faut surveiller.** Une interface sombre est plus difficile à
lire **en plein soleil**, et une partie du parc visé est un parc d'écrans bas de gamme,
souvent consultés dehors. C'est le seul argument sérieux contre cette décision, et il n'est
pas tranché par le raisonnement : il se tranche par l'observation. **À vérifier
explicitement pendant le test en groupe fermé.** Si la lisibilité diurne échoue là, on
ajoute une variante claire — avec des preuves, pas par précaution.

**Ce qui ne change pas.** L'or et l'action sont désormais la même couleur, ce qui était le
vrai défaut de la version précédente : la marque était ambre et les boutons sarcelle, donc
rien à l'écran ne ressemblait au produit. La lavande n'est **jamais** une action — un
bouton lavande se confondrait avec une présence.

## D-008 — Le consentement, sa version, et ce qu'il couvre

**Date** : 20 août 2026 · **Statut** : retenue

Le consentement est **recueilli à la création du compte**, dans la même requête, et
enregistré avec **le document, sa version, la date et l'origine** (`consents`, migration v7).

**La version est la colonne qui compte.** L'article 7.1 met la charge de la preuve sur le
responsable de traitement : un consentement non enregistré n'existe pas, même donné. Mais
un consentement enregistré *sans version* ne vaut guère mieux — on sait que la personne a
accepté quelque chose, sans savoir quoi, et le jour où les textes changent, cette preuve
ne prouve plus rien. Les textes sont donc versionnés dans le dépôt (`src/data/legal.ts`),
ce qui permet de retrouver ce que disait la 1.0.

**Une seule case pour deux documents.** Deux cases feraient croire qu'on peut accepter la
politique de confidentialité sans les conditions, ce qui est faux : le compte n'existe pas
sans les deux. Le serveur refuse d'ailleurs un lot partiel plutôt que de l'enregistrer à
moitié — un compte à moitié consenti est un état qu'aucun écran ne sait rattraper. **La
case n'est jamais précochée** : un consentement précoché n'est pas un consentement.

**Dans la même requête que la création, pas dans un appel séparé.** C'est une exception
assumée à la règle « préférer un appel séparé » (plan §9) : un appel séparé laisserait une
fenêtre, si courte soit-elle, où le compte existe sans la preuve de l'accord qui l'a
autorisé. Le champ reste **facultatif côté serveur**, pour qu'une application déjà
installée qui ne l'envoie pas puisse encore créer un compte — on ne suppose pas l'ordre de
déploiement. Un second point d'entrée (`POST /comptes/consentements`) sert la reprise :
nouvelle version des textes, ou compte créé par une version qui n'envoyait rien.

**Réappuyer ne repousse pas la date.** L'insertion est idempotente par version : c'est la
**première** acceptation qui fait foi. Une date repoussée ferait mentir la preuve
exactement le jour où on en aurait besoin.

**18 ans.** Le cercle met des adultes en relation sans qu'aucun professionnel ne supervise
les échanges, et le produit n'a pas les moyens d'encadrer un mineur en difficulté. Le
journal local, lui, n'implique personne d'autre — la limite d'âge porte sur le compte et le
cercle, pas sur l'usage hors ligne.

**La preuve meurt avec le compte.** `consents` est en cascade sur `accounts` : une fois
qu'il ne reste rien de la personne sur le serveur, il n'y a plus rien à justifier. Le
choix inverse — garder la preuve après effacement — se défendrait juridiquement, mais
garder une ligne rattachée à quelqu'un qui vient de tout supprimer contredit le geste qu'il
vient de faire. **Le texte de la politique disait d'abord l'inverse du schéma** ; c'est le
texte qui a été corrigé, dans le même commit.

**Ce que la preuve ne prouve pas.** Le serveur n'a pas les textes : il enregistre la
version qu'on lui déclare, pas ce que l'écran affichait. Un test côté application vérifie
que la version envoyée est exactement celle qui est affichée — c'est là, et nulle part
ailleurs, que ce lien est tenu.

**Ce qui reste ouvert** : les **mentions légales** — identité de l'éditeur et adresse de
contact — ne sont pas écrites, faute d'information. Elles ne font pas partie des documents
consentis, précisément pour qu'un changement d'adresse ne force pas un reconsentement
général. Elles doivent exister avant tout test avec de vraies personnes.

---

## D-007 — Le garde-fou local ne transmet rien

**Date** : 20 août 2026 · **Statut** : retenue

Quand le filtrage repère un signal de risque **sur l'appareil**, la ressource d'aide
s'affiche et **rien n'est envoyé** : ni le texte, ni le fait qu'un signal a été repéré.
L'entrée reste dans le journal privé, où elle était déjà. Vaut pour le partage d'une
entrée comme pour une réponse de soutien.

**Le contrôle serveur reste l'autorité** et n'a pas bougé : ce qui lui parvient est
réinspecté, et une entrée à risque y est écrite avec le statut `bloque` et signalée dans
`crisis_flags`. Ce chemin sert exactement à un cas, et il est réel : **une application
installée n'est pas mise à jour**. Le filtre d'un téléphone peut avoir des mois de retard
sur celui du serveur, et un client modifié existe aussi.

**Pourquoi ne pas envoyer.** Le texte concerné est le plus intime du produit. L'envoyer
reviendrait à poser sur le serveur précisément ce que D-001 en a retiré — et pour quel
gain ? La personne est anonyme : il n'existe aucun moyen de la joindre. Une relecture
humaine ne peut rien en faire d'autre que le lire. On stockerait donc le pire moment de
quelqu'un pour un geste qui n'aide personne.

**Et pour que l'aide marche hors ligne.** Le garde-fou doit s'afficher « indépendamment du
sort de la publication » — c'est la règle non négociable issue du §2.1 de la revue. Un
garde-fou qui attendrait la réponse du serveur ne s'afficherait pas dans un tunnel, ni sur
une connexion coupée, ni pendant une panne. Le faire tourner sur l'appareil est la seule
forme qui tienne cette promesse.

**Ce que ça coûte, à assumer.** La file de modération ne se remplit plus de signaux de
crise venant de clients à jour. Le compteur `crisis_flags` **n'est donc pas une mesure de
la détresse dans le produit**, et le lire comme telle serait une erreur : il compte les cas
où le filtre local a laissé passer ce que le serveur a vu. Une divergence avec la lettre du
plan §6.2, qui écrivait l'enregistrement sans distinguer les deux côtés.

**Ce qui reste ouvert** : rien ne compte non plus les déclenchements côté appareil. Savoir
à quelle fréquence le garde-fou se déclenche aurait une vraie valeur pour régler les motifs
— mais c'est une donnée sur un état de santé, et elle demande sa propre décision, pas un
compteur ajouté au passage.

---

## D-006 — Les quinze tags d'affinité, et ce qu'ils n'ouvrent pas

**Date** : 20 août 2026 · **Statut** : retenue

Le cercle se filtre par une **liste fermée de quinze tags**, sans texte libre, écrite dans
`shared/affinity-tags.ts`. Une entrée partagée en porte **un à trois**.

Isolement · Fatigue · Sommeil difficile · Anxiété · Tristesse · Colère · Charge mentale ·
Confiance en soi · Perte de sens · Honte · Deuil · Pression familiale · Souci d'argent ·
Peur de l'avenir · Besoin d'être écouté.

**Des états, jamais des situations.** « Isolement » décrit ce qu'on ressent et peut être
vrai de milliers de personnes ; « violences à la maison » décrit un fait, et dans une
communauté de quelques centaines il désigne quelqu'un. La règle du cahier des charges
n'est pas une préférence de style : c'est ce qui rend le tag non identifiant. Le texte
libre est exclu pour la même raison, et définitivement.

**Trois thèmes sont écartés volontairement**, et le module comme un test les gardent :

- **Les idées suicidaires ne sont pas un tag.** C'est le garde-fou de crise, avec la
  ressource d'aide à l'écran. En faire un filtre de lecture reviendrait à ranger la
  détresse aiguë dans un rayon qu'on parcourt — et à laisser une Oreille non formée
  choisir de s'y rendre.
- **Les violences subies ne sont pas un tag.** Un tag rend le sujet cherchable ; la
  personne qui le porte devient repérable par ceux-là mêmes qu'elle fuit.
- **Ni santé, ni orientation, ni religion, ni appartenance.** Ce sont des données
  sensibles au sens de l'article 394 du Code du numérique. D-001 a vidé le serveur de ces
  données ; les y remettre par la porte du tag annulerait la décision, sur un champ
  structuré et requêtable, donc pire que du texte libre.

**Un à trois tags par entrée.** Zéro tag met l'entrée dans l'angle mort : elle n'apparaît
dans aucun filtre, c'est-à-dire exactement le contenu sans réponse que le produit cherche
à éviter. Au-delà de trois, tout le monde coche tout, le filtre ne filtre plus, et les
Oreilles retrouvent le mur indifférencié que les tags devaient supprimer.

**Les identifiants sont un format persisté**, comme les valeurs de profil (D-004) : ils
partent en base et reviennent dans des entrées écrites il y a des mois. On en ajoute par
migration, on n'en renomme aucun, et on ne retire pas un tag encore porté. Ils sont écrits
sans accent ni majuscule — ils voyagent dans des URL de filtre et des scripts de reprise,
où un accent se recopie mal.

**Ce qui reste ouvert** : la liste est écrite en français métropolitain courant. « Charge
mentale » et « Perte de sens » sont des formulations lettrées, et rien ne prouve qu'elles
parlent au public visé. Elles se relisent avec les mêmes locuteurs que les motifs de
risque en fon et en yoruba (plan §6.1), avant l'ouverture. Un tag que personne ne
comprend est un tag que personne ne coche.

---

## D-005 — La règle de saturation de la modération, écrite à froid

**Date** : 19 août 2026 · **Statut** : retenue

**Au-delà de 20 éléments ouverts dans la file, ou d'un élément ouvert depuis plus de
24 h, les nouvelles inscriptions sont suspendues** jusqu'à ce que la file redescende.

**Les deux seuils déclenchent indépendamment.** Vingt éléments frais sont tenables en une
soirée ; un seul signal de crise vieux de deux jours ne l'est pas. Une moyenne rendrait
invisible exactement le cas qui compte : la ligne oubliée dans une file par ailleurs
saine.

**Pourquoi suspendre les inscriptions plutôt que laisser filer.** Le produit s'adresse à
des personnes vulnérables. Laisser la file s'allonger, c'est promettre une relecture qui
n'a pas lieu — et la promesse est déjà faite à l'écran de profil (D-004). Fermer la porte
d'entrée est réversible en une journée ; un incident sur une personne non relue ne l'est
pas.

**Écrite maintenant parce qu'elle ne s'écrira pas plus tard.** Le jour où la file déborde,
la tentation est de se dire « encore un effort » plutôt que de fermer. Une règle écrite
sous pression est une règle qu'on n'applique pas.

**Constatée par la machine, appliquée par une personne.** L'outil de modération affiche
l'état de la file et le bandeau quand le seuil est franchi ; il ne suspend rien tout seul.
Couper les inscriptions sans humain, un dimanche soir, sur un pic passager, coûterait plus
que d'attendre le lendemain.

**Ce qui reste ouvert** : le mécanisme de suspension lui-même n'existe pas encore — il n'y
a pas d'interrupteur qui ferme les inscriptions. Il se pose au jalon 6, avec le reste du
pré-lancement. D'ici là, la règle se lit et s'applique à la main.

---

## D-004 — Deux profils, déclarés librement, sans droit attaché

**Date** : 19 août 2026 · **Statut** : retenue · **Décideur** : Ednord

Un compte porte un **type de profil** à deux valeurs : `partage` (« Je traverse quelque
chose ») et `oreille`. Il se choisit librement à la création et se change à tout moment,
depuis l'écran de compte.

**`partage` par défaut**, y compris pour les comptes créés avant l'existence de la colonne.
Le défaut inverse donnerait le rôle d'Oreille à des comptes qui ne l'ont pas demandé — or
c'est précisément l'entrée que rien ne filtre (revue §2.4).

**Aucun droit n'est attaché au profil aujourd'hui.** Le cercle n'existe qu'au jalon 4 ;
d'ici là, c'est une déclaration d'intention, et l'écran le dit. Se déclarer Oreille
n'ouvre rien et ne dispense de rien.

**Pas de validation à la déclaration, mais un engagement pris à l'écran** : les premières
réponses d'une nouvelle Oreille seront relues avant d'être visibles. C'est la mitigation
§2.4 de la revue sous une forme qui ne demande pas d'outil d'administration au jalon 2.
Cette phrase est affichée aux gens : le jalon 4 ne peut pas ouvrir le cercle sans elle,
sinon l'écran ment.

**Les deux valeurs sont un format persisté.** Elles vivent en base sous une contrainte
`check` posée par la migration v2, elles transitent sur le réseau, et elles sont recopiées
dans le client — `shared/` n'arrive qu'au jalon 3. En ajouter une demande une migration,
jamais une simple édition du code : une valeur écrite en base qu'une instance plus ancienne
ne sait pas lire est une erreur qui ne se voit qu'en production.

---

## D-003 — Six mots, et la liste BIP39 française figée dans le dépôt

**Date** : 19 août 2026 · **Statut** : retenue

Le code de récupération tire **six mots** de la liste BIP39 française, recopiée telle quelle
dans un fichier du dépôt — pas une dépendance npm.

**Six et non « cinq à six »** : 2048 mots portent 11 bits chacun. Cinq mots donnent 55 bits,
sous le plancher de 60 exigé par la revue §2.3 ; six en donnent 66. Les trois documents qui
écrivaient « au moins 60 bits, 5 à 6 mots » se contredisaient.

**Figée plutôt qu'importée** : la liste fait partie du format persisté. Un mot réordonné par
une montée de version invaliderait des codes déjà remis à des gens, sans correction à
distance possible. Un test épingle sa longueur et son empreinte.

**Deux conséquences à l'écriture** : la saisie se normalise (minuscules, accents retirés) —
un code se retape à la main sur un clavier Android, dans un mauvais moment. Et aucune
validation mot à mot côté client, qui redonnerait l'indice que le message d'échec unique
retire.

---

## D-002 — Monorepo sur Vercel, base chez Neon

**Date** : 19 août 2026 · **Statut** : retenue · **Décideur** : Ednord

Tout le dépôt part sur **Vercel** — la PWA et le backend dans le même monorepo — et la base
est un **Postgres Neon en région Francfort** (`aws-eu-central-1`), la plus proche du Bénin
que Neon propose. Les fonctions Vercel se règlent sur la même région (`fra1`) : c'est la
seule chose à ne pas rater, une base à Francfort servie depuis Washington paierait un
aller-retour sur chaque requête.

**Pourquoi ça suffit largement.** Lueur est un side project en MVP, et D-001 vide le chemin
quotidien de tout appel serveur : check-in, journal, tableau d'humeur sont locaux. Le
serveur ne voit que la création de compte, la récupération et le partage au cercle — des
gestes rares, délibérés, où une seconde d'attente ne coûte rien tant que l'interface la
montre honnêtement plutôt que d'afficher un succès avant confirmation.

Le démarrage à froid de Neon et la latence Cotonou-Francfort sont donc acceptés tels quels.
Si un test réel les rend pénibles, la veille se désactive sur un plan payant — c'est la
première dépense à envisager, pas un sujet d'architecture.

**Ce qui reste ouvert** : la forme exacte du backend Express sur Vercel (fonctions
serverless sous `api/`) se tranche en l'écrivant. Le jalon 2 se développe contre un Postgres
local, l'URL Neon arrive au premier déploiement.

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
