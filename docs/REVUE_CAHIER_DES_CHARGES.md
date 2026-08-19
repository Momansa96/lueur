# Revue du cahier des charges Lueur v1.0

Revue du document « Cahier des charges — Lueur, version 1.0 MVP » (rédigé le 15 août 2026).
Revue effectuée le 15 août 2026, sur le document seul : aucun code n'existe à cette date.

Aucune décision n'est prise ici. Ce document liste ce qui doit être tranché, corrigé ou
ajouté **avant** d'écrire du code, avec pour chaque point le scénario d'échec concret qui
le justifie. Sauf mention contraire, les références de type « §7.5 » renvoient aux
sections du **cahier des charges** ; les renvois internes à cette revue sont signalés
comme tels.

Les cinq hypothèses non vérifiées de la première rédaction ont depuis été instruites : les
résultats sont en section 7 de ce document, et les sections concernées ont été corrigées
en conséquence — dont une où cette revue se trompait (part d'iOS au Bénin).

**Décision prise depuis cette revue** : le journal et l'humeur restent sur l'appareil,
seul le contenu partagé transite par le serveur. Voir [DECISIONS.md](DECISIONS.md),
entrée D-001, qui prime sur ce document et sur le cahier des charges v1.0 en cas de
divergence — en particulier sur le modèle de données du §6.

**Sommaire** — 1. Verdict · 2. Défauts bloquants · 3. Incohérences du document ·
4. Questions de fond à trancher · 5. Re-priorisation proposée · 6. Ce qui manque au
périmètre · 7. Vérifications (faites le 15 août 2026)

---

## 1. Verdict

Le cahier des charges est solide et exploitable. Trois qualités le distinguent :

- le positionnement éthique (§2) est écrit **avant** les fonctionnalités et sert
  réellement de contrainte de conception, pas de préambule décoratif ;
- le hors-scope (§4) est documenté avec sa justification — notamment le refus du chatbot,
  écarté par choix éthique et non par manque de temps ;
- les risques (§12) sont nommés, y compris ceux qui touchent la personne qui construit
  (charge de modération solo).

Il porte cependant **un défaut de conception grave** (§2.1 ci-dessous), **un risque
produit majeur absent** (§2.2), **trois défauts de sécurité concrets** (§2.3 à §2.5), et
une série d'incohérences entre sections qui rendent certaines fonctionnalités décrites
non représentables dans le modèle de données proposé.

---

## 2. Défauts bloquants

### 2.1 Le garde-fou isole précisément la personne qu'il devrait protéger

**Où** — §7.5 : « Le contenu à risque n'est jamais publié automatiquement dans le cercle,
il est mis en file d'attente de revue avant publication, ou simplement bloqué du partage
public. »

**Scénario d'échec** — Une personne écrit à 2 h du matin une entrée contenant « je n'en
peux plus, j'ai envie que ça s'arrête ». Le filtre se déclenche. Son entrée n'est pas
publiée. Personne ne lui répond. Elle voit les autres entrées du cercle recevoir du
soutien. La seule personne du système à qui le cercle a été refusé est celle qui allait le
plus mal, et elle l'apprend par un message qui ressemble à un rejet. La revue humaine
intervient quatorze heures plus tard.

**Pourquoi c'est bloquant** — Le mécanisme produit l'inverse de la vision (§1, « sortir de
l'isolement »), et contredit §2.2 qui exige une escalade **humaine** : mettre en file
d'attente n'est pas une escalade, c'est une mise en attente.

**À trancher avant tout code**

- La ressource d'aide humaine s'affiche **immédiatement à l'écran**, indépendamment du
  sort de la publication. Ce point n'est pas négociable et doit être écrit comme tel.
- Choisir une bonne fois entre publier malgré le signalement (avec ressource affichée) et
  ne pas publier. Si on ne publie pas, le dire franchement, sans que ce soit vécu comme
  une porte fermée, et basculer l'entrée dans le journal privé de la personne.
- La file de revue ne doit jamais être présentée à l'utilisateur — ni pensée en interne —
  comme « quelqu'un va s'en occuper ».

### 2.2 Le cercle vide : risque produit numéro un, absent de la §12

**Scénario d'échec** — Une personne en détresse fait le pas le plus difficile, écrire, et
n'obtient aucune réponse. C'est une confirmation active du sentiment d'abandon, sur la
population la plus vulnérable au rejet. Aucun autre échec du produit n'a ce coût.

**Pourquoi la structure du système travaille contre nous**

- Le recrutement naturel amène des personnes en traversée, pas des Oreilles. Le ratio
  nécessaire est l'inverse du ratio spontané.
- §7.4 impose un quota de réponses **côté Oreille**, ce qui réduit encore l'offre. Le
  raisonnement (éviter l'épuisement, répartir le soutien) est juste, mais le levier est
  mal placé : plafonner plutôt le **nombre de réponses reçues par entrée** (2 ou 3)
  répartit sans brider les volontaires.

**À ajouter au périmètre** — une garantie structurelle de réponse. Pistes : le partage en
mode cercle n'est ouvert que si N Oreilles sont actives ; une file « sans réponse depuis
6 h » remontée en tête pour les Oreilles ; en phase 5, un noyau d'Oreilles recrutées à la
main avant toute ouverture.

**Métriques (§11)** — « délai moyen de réponse » doit devenir un objectif avec seuil, pas
une observation. Et il manque la vraie métrique de sécurité produit : **part des entrées
partagées restées sans aucune réponse**.

### 2.3 Le code de récupération est énumérable

**Où** — §5.3.1, format `lueur-mauve-42-etoile`.

**Calcul** — avec des listes plausibles (30 couleurs, 100 nombres, 30 objets), l'espace
fait environ 10^5 combinaisons, soit ~17 bits d'entropie.

**Scénario d'échec** — un attaquant teste des codes depuis quelques dizaines d'adresses IP
et accède au **journal intime** de personnes en dépression. C'est le pire incident
possible pour ce produit. La limitation de tentatives prévue au §7.8 ne suffit pas face à
un espace aussi petit.

**Correctif** — viser au moins 60 bits : 5 à 6 mots tirés d'une liste type BIP39
(2048 mots) donnent 55 à 66 bits et restent notables sur un papier.

**Conséquence technique à traiter en même temps** — `recovery_code_hash` (§6) avec
bcrypt ou argon2 **interdit la recherche indexée** : retrouver un compte exigerait de
parcourir toute la table en comparant chaque hash. Deux solutions : préfixer le code d'un
identifiant public non secret (`lueur-7f3a-<secret>`) stocké en clair et indexé, le hash
ne servant plus qu'à vérifier ; ou utiliser un HMAC déterministe avec un pepper serveur.
À décider maintenant, pas à 10 000 comptes.

### 2.4 Le `user_id` en IndexedDB est un jeton porteur permanent

**Où** — §5.3.2 : le `user_id` sert à la fois d'identifiant et de preuve d'identité, et
est stocké en IndexedDB.

**Scénario d'échec** — IndexedDB est lisible par n'importe quel JavaScript de la page. Un
script tiers compromis ou une faille XSS expose un secret qui n'est ni révocable, ni
expirable, ni renouvelable. L'accès au compte est perdu définitivement, sans moyen de
couper.

**Correctif** — séparer identifiant et preuve : un jeton de session opaque en cookie
`httpOnly` + `SameSite=Strict` (révocable, renouvelable), IndexedDB ne conservant que le
drapeau « ce navigateur a un compte ». Ne coûte rien en anonymat.

### 2.5 Le filtrage anti-coordonnées donne une fausse assurance

**Où** — §2.4, « filtrage automatique obligatoire dès le MVP ».

Un regex attrape `+229 97...` et `instagram.com/x`. Il n'attrape pas « écris-moi à jean
point dupont arobase gmail », ni un numéro écrit en toutes lettres, ni un pseudo espacé
caractère par caractère. C'est un ralentisseur, pas une barrière. Le document doit le dire
explicitement, faute de quoi la conception s'appuiera dessus comme sur une sécurité.

**Le risque réel qui se cache derrière** — rien ne filtre l'entrée côté Oreille. Le compte
se crée silencieusement à la première visite (§7.1), sans email ni friction : quelqu'un
qui cherche à approcher des personnes vulnérables entre en trois secondes, et se recrée un
compte en trois secondes après bannissement.

**Mitigations à arbitrer** — revue manuelle de la première réponse de chaque nouvelle
Oreille ; quota qui s'élargit avec l'ancienneté du compte ; signal anti-recréation.

**Tension à trancher explicitement** — un signal anti-recréation entre en contradiction
frontale avec §5.3.4 (aucune donnée de connexion conservée). Cette tension doit être
arbitrée dans le document, pas découverte au premier incident.

---

## 3. Incohérences entre sections du document

| Où | Problème |
|---|---|
| §6 `journal_entries` | Aucune colonne de statut, alors que §7.5 décrit une file d'attente avant publication. La fonctionnalité décrite n'est pas représentable dans le schéma. Ajouter `status` : `prive` / `en_revue` / `publie` / `bloque`. |
| §6 `crisis_flags` | Ne référence qu'une `journal_entry_id`, alors que §9 applique le filtrage **aussi** aux `support_responses`. Impossible de signaler une réponse à risque. |
| §6 `journal_entries.flagged_risk` et table `crisis_flags` | Deux sources de vérité pour le même état ; elles divergeront. Garder la table, supprimer le booléen. |
| §8 et §6 | La table des abonnements push (`endpoint`, clés, `user_id`) décrite au §8.2 n'existe pas dans le modèle de données. |
| §6 `notif_hour TIME` | Aucun fuseau horaire. Serveur en UTC, utilisateur à Cotonou (UTC+1) : la notification de 21 h part à 22 h. Stocker le fuseau IANA de l'utilisateur. |
| §6 `mood_entries` | Aucune contrainte d'unicité par jour alors que §7.2 impose un check-in quotidien. « Le jour » doit en outre être défini dans le fuseau de l'utilisateur, sinon un check-in à 23 h et un autre à 1 h comptent pour le même. |
| §6 `reports` | Aucune unicité sur (signaleur, cible) : un utilisateur peut signaler quatre cents fois la même entrée et noyer la file de modération. |
| §7.8 | La limitation de tentatives sur le code de récupération n'a aucune table pour la porter. |
| §6, remarque de conception | La purge à 90 jours ne doit pas s'appliquer au journal **privé** : l'utilisateur perdrait son propre historique sans s'y attendre. Purger le partagé, conserver le privé, ou laisser le choix. |
| §4 et §7 | Aucun écran de modération n'est listé, alors que §9 fait de la revue des `reports` et `crisis_flags` une exigence du MVP. Sans back-office, la modération n'existe pas. |
| §4 et §8 | Rien n'est prévu pour prévenir une personne que **son entrée a reçu une réponse**. C'est de loin la notification la plus utile du produit, bien avant le rappel d'humeur. |
| §9 | « Délai maximum de traitement (ex. 24 h) communiqué dans les CGU » : à ne pas écrire. Un délai annoncé sur de la détection de crise est un engagement intenable une nuit de fièvre, et il expose juridiquement. Décrire ce qui est fait (« les signalements sont relus par une personne, aussi vite que possible »), pas un chiffre. |
| §6 `users` | Rien ne trace la suppression de compte prévue au §4. À trancher : que deviennent les entrées partagées et les réponses reçues par d'autres — suppression en cascade ou anonymisation ? |

---

## 4. Questions de fond à trancher

### 4.1 Le statut RGPD est mal posé

§2.3 assimile « pas de données identifiantes » à « pas de données personnelles ». C'est
inexact : un `user_id` persistant lié à des entrées de journal constitue une donnée
**pseudonymisée**, donc pleinement soumise au RGPD. Le contenu des entrées relève en outre
de l'article 9 (données de santé), avec consentement explicite requis.

Conséquences pratiques à intégrer au document : registre de traitement, politique de
confidentialité, base légale, et surtout un mécanisme d'exercice des droits (accès,
effacement) où le code de récupération sert de preuve d'identité.

**Vérification du 15 août 2026** (détail en §7.5) : le cadre béninois est la loi
n° 2017-20 portant Code du numérique, Livre 5, sous le contrôle de l'APDP. Il impose des
**formalités préalables au traitement** — déclaration ou demande d'autorisation selon le
cas. Un traitement de données de santé par un acteur privé relève très probablement du
régime d'autorisation préalable : c'est une démarche administrative à instruire tôt, pas
une case à cocher la veille du lancement. Si des utilisateurs européens s'inscrivent, le
RGPD s'ajoute.

### 4.2 La ressource d'aide n'existe pas — vérifié, voir §7.1

§7.5 renvoie à « une ligne d'écoute locale à identifier ». Tout le positionnement éthique
(§2.2, escalade humaine systématique) repose sur son existence.

**Vérification du 15 août 2026 : il n'existe aucune ligne nationale d'écoute
psychologique ni de prévention du suicide au Bénin.** Le détail des recherches et des
ressources réellement disponibles est en §7.1. Deux conséquences immédiates :

- Le §2.2 du cahier des charges promet une escalade qui n'a nulle part où aller. La
  promesse doit être réécrite en fonction de ce qui existe vraiment, pas l'inverse.
- Les annuaires internationaux publient pour le Bénin un numéro « prévention du suicide,
  24 h/24 » qui est en réalité **celui de la police**. Recopier une source d'apparence
  fiable est exactement le piège que §7.5 voulait éviter en écrivant « ne pas placer un
  numéro générique non vérifié ». Voir §7.1 pour ce qu'il ne faut surtout pas afficher.

**Cela reste le premier point à instruire, avant toute décision technique** — mais la
question n'est plus « laquelle choisir », elle est « que met-on à la place ».

### 4.3 La géographie n'est pas répercutée dans la stack

Le §5 raisonne comme pour un utilisateur européen sur fibre. Si la cible est l'Afrique de
l'Ouest, deux conséquences :

- connectivité intermittente et données mobiles payées au volume : l'**offline-first**
  (écrire son journal hors ligne, synchroniser ensuite) vaut plus que le push, et la
  taille du bundle devient une métrique produit ;
- concernant iOS, **la première version de cette revue se trompait**. Elle affirmait que
  l'inquiétude des §8 et §12.3 était surdimensionnée du fait d'une part d'iOS faible sur
  la zone. Mesure StatCounter de juillet 2026 pour le Bénin : Android 80,89 %,
  **iOS 18,95 %** (voir §7.3). Près d'un utilisateur sur cinq — la contrainte iOS est
  donc bien réelle. Cela ne change pas la recommandation de sortir le push du MVP (§5.2),
  cela la renforce : il faut de toute façon un chemin sans push pour une part
  significative du public.

### 4.4 Le choix de Neon mérite d'être re-challengé

> **Dépassé** — tranché autrement en D-002 : monorepo sur Vercel, base chez Neon.
> L'analyse ci-dessous est conservée pour mémoire.

Les arguments du §5.1 sont « pas de gestion d'infra » et « scale à zéro ». Or un VPS avec
Postgres et une chaîne de déploiement maîtrisée existe déjà : « pas de gestion d'infra »
n'apporte presque rien de plus, tandis que Neon ajoute un aller-retour réseau
backend vers DB sur chaque requête, plus un démarrage à froid au réveil.

**Vérification du 15 août 2026** (détail en §7.4) : Neon n'a aucune région en Afrique, la
plus proche est Francfort ; le démarrage à froid est de 300 à 800 ms, pour un temps
jusqu'à la première requête de 500 ms à 1 s ; la mise en veille intervient après 5 minutes
d'inactivité et ne peut être désactivée qu'à partir des plans payants. Autrement dit, sur
une application peu utilisée au lancement — exactement le cas de Lueur — **presque chaque
session commence par un démarrage à froid**, cumulé à la latence Cotonou-Francfort. Le
« scale à zéro » présenté comme un avantage au §5.1 est, pour ce produit, le principal
inconvénient. Neon recommande d'ailleurs lui-même de co-localiser application et base.

Postgres à côté du backend est plus simple, plus rapide et également gratuit. À confirmer
avec l'agent `sprintalys-devops` avant d'arrêter l'architecture (convention §18).

### 4.5 Le tableau de bord d'humeur mérite une passe éthique

§7.6 : « sans commentaire interprétatif » est le bon réflexe, mais une courbe **est** une
interprétation. Montrer une pente descendante à quelqu'un en dépression peut nourrir
exactement la rumination que §7.3 cherche à éviter.

Piste : points bruts sans ligne de tendance ni moyenne, et pas de vue 30 jours par défaut.

### 4.6 La détection par mots-clés a deux taux d'erreur

En français seul, elle ratera beaucoup (langues locales, argot, périphrases) et produira
des faux positifs (« je me tue au travail », paroles de chanson). Ce n'est pas une raison
de l'abandonner, c'en est une de ne jamais la présenter comme une sécurité — ni dans
l'app, ni en interne.

---

## 5. Re-priorisation proposée

1. **La sécurité ne peut pas rester en phase 3, après le cercle en phase 2.** Si un test
   utilisateur a lieu entre les deux, des personnes vulnérables sont exposées sans filet.
   Découpage proposé : phase 2 = journal **privé** seul (aucune interaction possible,
   donc aucun risque) ; phase 3 = cercle, filtrage, garde-fou, signalement et back-office
   de modération livrés ensemble.
2. **Sortir le Web Push du MVP.** C'est la brique la plus risquée techniquement (§12.3)
   pour la valeur la plus faible : un rappel in-app au lancement suffit, et ce repli est
   déjà prévu au §8. Le temps libéré va à la modération et au recrutement des Oreilles,
   qui sont les deux vrais goulots d'étranglement.
3. **Phase 0 réordonnée**, à la lumière des vérifications de la section 7 :
   - **Démarcher l'ABMS (ligne 7344) et le service de psychiatrie du CNHU.** Ce n'est plus
     une recherche documentaire — elle est faite, la réponse est « rien n'existe » — mais
     une démarche relationnelle à délai long, qui doit donc partir en premier et courir
     pendant le reste du développement. Voir §7.1.
   - **Engager la formalité APDP** (déclaration ou autorisation préalable, §7.5) : délai
     administratif, à lancer tôt.
   - Décision sur la base (§4.4) — tranchée depuis en D-002.
   - Liste fermée des tags d'affinité et des prompts de journal.
   - Le test iOS descend en dernier : les contraintes sont désormais connues (§7.2) et la
     recommandation est de sortir le push du MVP.

---

## 6. Ce qui manque au périmètre MVP

- **Back-office de modération** (revue des `reports` et `crisis_flags`). Sans lui, §9 n'est
  pas livrée.
- **Écran de consentement et CGU / politique de confidentialité**, avec enregistrement de
  la version consentie et de l'horodatage.
- **Blocage d'un utilisateur** ou masquage d'une entrée pour soi.
- **Notification in-app d'une réponse reçue** sur sa propre entrée.
- **Métrique** : part des entrées partagées restées sans réponse (voir §2.2).

---

## 7. Vérifications — effectuées le 15 août 2026

Les cinq points énoncés de mémoire lors de la première rédaction de cette revue ont été
vérifiés par recherche documentaire. Résultat : **une hypothèse confirmée et aggravée**
(§7.1), **une hypothèse fausse à corriger** (§7.3), trois points précisés.

Réserve de méthode : ces vérifications sont documentaires. Les numéros de téléphone
listés en §7.1 n'ont **pas** été appelés. Aucun ne doit être affiché dans l'application
avant d'avoir été composé et vérifié en conditions réelles, y compris à 3 h du matin.

### 7.1 Lignes d'écoute au Bénin — hypothèse CONFIRMÉE, et le piège est pire que prévu

**Il n'existe aucune ligne nationale d'écoute psychologique ni de prévention du suicide
au Bénin.** Aucun équivalent du 3114 français ou du 1324 gabonais.

**Le piège à connaître avant tout.** Les annuaires internationaux de lignes d'aide
(LetsConnect Canada, Find A Helpline) publient pour le Bénin une entrée intitulée
« Benin Emergency Hotline — service 24 h/24 pour les personnes en situation d'urgence ou
à risque de suicide, tél. 117 ». Or **117 est le numéro de la Police Républicaine**,
relancé comme numéro vert gratuit le 7 novembre 2025. Ces annuaires ont simplement
étiqueté le numéro de police national en « ligne de prévention du suicide ».

Afficher 117 dans le garde-fou de Lueur reviendrait à envoyer vers la police une personne
qui vient d'écrire des idées suicidaires. Dans un contexte où la maladie mentale est
stigmatisée, c'est au mieux inefficace, au pire dissuasif pour tout usage ultérieur de
l'app. C'est très exactement le « numéro générique non vérifié » que le §7.5 du cahier des
charges interdisait — sauf qu'il provient d'une source qui a toutes les apparences du
sérieux. **Ne pas afficher 117.**

**Ce qui existe réellement, et ce que ça vaut :**

| Ressource | Numéro | Réalité |
|---|---|---|
| SAMU Bénin | 112 | Urgence médicale. Pertinent pour une tentative en cours, sans objet pour une écoute. |
| Ligne d'Assistance aux Enfants (Min. Affaires sociales / UNICEF) | 138 | Gratuite, 24 h/24, tous réseaux. Périmètre : violences et abus **sur enfants**. Panne documentée en août 2023, avec repli communiqué sur un numéro payant joignable seulement de 8 h à 21 h : la disponibilité annoncée ne peut pas être présumée. |
| Ligne verte ABMS (Association Béninoise pour le Marketing Social) | 7344 | Gratuite sur MTN, Moov et BBCOM. Appels **anonymes et confidentiels**, téléconseillers formés, public adultes et adolescents, plus de 210 000 appels en 2018. Thèmes : IST/VIH, sexualité, santé reproductive, planification familiale, paludisme, violences faites aux femmes. **La santé mentale n'en fait pas partie.** |
| CNHU de Psychiatrie de Cotonou | +229 01 21 30 10 54 (à retester) | Standard hospitalier en heures ouvrables. Pas une ligne de crise. |

Contexte à garder en tête : le pays compterait de l'ordre de 13 psychiatres et 6
psychologues hautement qualifiés pour environ 12 millions d'habitants (chiffre issu d'un
article de presse, à re-sourcer auprès du Programme national de lutte contre les maladies
non transmissibles avant toute citation publique).

**Ce que ça impose au produit.** La §2.2 du cahier des charges (« escalade humaine
systématique ») promet une porte de sortie qui n'existe pas. Trois voies possibles, à
trancher — c'est la décision la plus structurante du projet :

1. **Partenariat.** La ligne 7344 de l'ABMS est structurellement la plus proche de ce dont
   Lueur a besoin : gratuite, anonyme, confidentielle, adultes et adolescents,
   téléconseillers déjà formés à l'écoute sur des sujets intimes. Il lui manque le
   périmètre santé mentale. C'est le premier interlocuteur à contacter. Le service de
   psychiatrie du CNHU est le second.
2. **Liste de lieux plutôt que numéro unique.** Afficher des structures identifiées avec
   leurs horaires réels, plus le 112 pour l'urgence vitale, en disant clairement ce que
   chacune fait et quand elle répond.
3. **Reformulation honnête.** Si ni l'une ni l'autre n'aboutit, réécrire la §2.2 pour ne
   plus promettre une escalade que le produit ne peut pas assurer, et l'assumer
   explicitement auprès des utilisateurs. Une promesse non tenue sur ce terrain est pire
   que pas de promesse.

**À ne pas faire dans tous les cas** : afficher un numéro parce qu'un annuaire le donne.

### 7.2 Web Push sur Safari iOS — confirmé, contraintes stables

Les contraintes annoncées au §8 du cahier des charges sont exactes :

- iOS 16.4 ou supérieur (mars 2023). Plus de 95 % des iPhone dans le monde sont sur
  iOS 16 ou plus début 2026, donc la version n'est pas le facteur limitant.
- **La PWA doit être ajoutée à l'écran d'accueil.** L'API Push n'est pas accessible depuis
  un onglet Safari ordinaire. C'est le vrai facteur limitant.
- Aucune invite d'installation automatique : l'ajout à l'écran d'accueil est un geste
  manuel (Partager, puis « Sur l'écran d'accueil ») qu'il faut expliquer dans l'app.
- Depuis iOS 26, tout site ajouté à l'écran d'accueil s'ouvre par défaut en web app.
  Safari 18.4 a ajouté le Declarative Web Push.

Point non tranché, sans effet ici : des sources 2026 affirment encore que le push web ne
fonctionne pas sur iOS dans l'Union européenne. Apple avait bien annoncé la suppression
des web apps écran d'accueil en UE en février 2024, puis fait marche arrière le 1er mars
2024 ; les sources se contredisent sur l'état actuel du push. **Sans objet pour une cible
Bénin**, à réinstruire seulement si des utilisateurs européens deviennent une cible.

### 7.3 Part iOS au Bénin — HYPOTHÈSE FAUSSE, corrigée

StatCounter, juillet 2026, Bénin, mobile : **Android 80,89 %, iOS 18,95 %**, KaiOS 0,14 %.

La première version de cette revue affirmait que la part d'iOS sur la zone était faible et
que l'inquiétude du cahier des charges était surdimensionnée. C'est faux : près d'un
utilisateur sur cinq. La §4.3 a été corrigée en conséquence. La recommandation de sortir
le push du MVP n'en est que renforcée : un chemin sans push est nécessaire pour une part
significative du public, quoi qu'il arrive.

### 7.4 Neon — précisé

> **Conclusion dépassée** — voir D-002. Les mesures restent valables, l'arbitrage non.

- **Aucune région en Afrique ni au Moyen-Orient.** Régions européennes : Francfort
  (`aws-eu-central-1`) et Londres (`aws-eu-west-2`). Le reste couvre États-Unis,
  Asie-Pacifique et Amérique du Sud.
- **Démarrage à froid** : 300 à 500 ms typiques, jusqu'à 800 ms selon la taille du
  compute ; temps total jusqu'à la première requête entre 500 ms et 1 s.
- **Mise en veille** après 5 minutes d'inactivité par défaut. La maintenir chaude
  (5 min, 30 min ou indéfiniment) est une option des plans payants — donc indisponible sur
  le tier gratuit retenu au §5.2 du cahier des charges.
- Les régions Azure sont dépréciées : plus de création de projet depuis octobre 2026.
- Neon recommande explicitement de co-localiser application et base de données.

Conclusion : sur une app à faible trafic, la veille se déclenche en permanence, donc
presque chaque session paie le réveil, en plus de la latence Cotonou-Francfort. Voir §4.4.

### 7.5 Cadre de protection des données au Bénin — confirmé et plus contraignant que prévu

- **Texte applicable** : loi n° 2017-20 du 20 avril 2018 portant Code du numérique en
  République du Bénin, modifiée par la loi n° 2020-35 du 6 janvier 2021. Le **Livre 5**
  est le siège de la protection des données personnelles et de la vie privée.
- **Autorité de contrôle** : APDP, Autorité de protection des données personnelles
  (ancienne CNIL béninoise).
- **Champ d'application** : le texte vise toute personne physique quelle que soit sa
  nationalité ou sa résidence.
- **Point dur, non anticipé par le cahier des charges** : les articles 405 et 407
  imposent des **formalités préalables** au traitement — déclaration pour le cas général,
  **demande d'autorisation** pour les données sensibles.
- **L'article 394 classe les données de santé parmi les données sensibles.** Le contenu
  d'un journal d'humeur et d'entrées écrites par une personne en dépression relève de
  cette catégorie. Lueur n'est donc pas dans le régime léger de la déclaration mais dans
  celui de l'**autorisation préalable de l'APDP**, comme un professionnel de santé.
- **Délai d'instruction annoncé : 45 jours calendaires** à compter de la réception de la
  demande. Ce délai court sur un dossier complet et recevable ; un dossier incomplet le
  remet à zéro. Tabler sur plusieurs mois entre la première prise de contact et
  l'autorisation.
- **Non confirmé, à instruire directement auprès de l'APDP** : composition exacte du
  dossier, frais éventuels, effet du silence de l'autorité passé le délai, et sanctions
  encourues en cas de traitement sans formalité. Ces points n'ont pas été trouvés dans les
  sources consultées.
- **Question préalable à trancher** : qui est le responsable de traitement déclaré ?
  Une personne physique peut l'être, mais c'est elle qui porte la responsabilité. Pour une
  application de santé mentale ouverte au public, le choix d'une structure juridique
  (association, société) doit être arbitré **avant** le dépôt du dossier.

Si des utilisateurs européens s'inscrivent, le RGPD s'applique en plus, avec le régime de
l'article 9 sur les données de santé (voir §4.1).

---

## Sources des vérifications

- Numéros d'urgence du Bénin, liste ARCEP : [Bénin Web TV](https://beninwebtv.bj/benin-voici-les-numeros-durgence-et-dassistance-a-connaitre/) · [ARCEP, plan national de numérotation](https://arcep.bj/wp-content/uploads/2022/02/Structure-d%C3%A9taill%C3%A9e-du-PNN-janvier-2021.pdf)
- Numéro vert 117 de la Police Républicaine, lancé le 7 novembre 2025 : [Banouto](https://www.banouto.bj/societe/article/20251108-benin-la-police-republicaine-lance-un-nouveau-numero-vert-117-et-explique)
- Entrée « Benin Emergency Hotline / 117 » présentée comme ligne de prévention du suicide : [LetsConnect Canada](https://letsconnectcanada.ca/lifelinesproject/benin) · [Find A Helpline](https://findahelpline.com/countries/bj)
- Ligne d'Assistance aux Enfants 138 : [Gouvernement du Bénin](https://www.gouv.bj/article/552/assistance-aux-enfants-victimes-de-violences-mise-en-service-du-numero-gratuit-138/) · panne d'août 2023 : [Gouvernement du Bénin](https://www.gouv.bj/article/2327/protection-enfance-benin-ligne-assistance-enfants-panne-technique/)
- Ligne verte 7344 de l'ABMS : [abmsbj.org](https://abmsbj.org/ligne-verte/)
- Psychiatrie et démographie des professionnels au Bénin : [PNLMNT Bénin](https://pnlmnt.bj/la-sante-mentale-une-priorite-pour-tous) · [OMS Afro](https://www.afro.who.int/fr/news/au-benin-le-role-crucial-des-psychologues-dans-la-lutte-contre-la-covid-19)
- Web Push iOS, contraintes : [MagicBell](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide) · [Pushpad](https://pushpad.xyz/blog/ios-special-requirements-for-web-push-notifications)
- Revirement d'Apple sur les web apps en UE, mars 2024 : [The Register](https://www.theregister.com/software/2024/03/02/apple-reverses-decision-to-remove-home-screen-web-apps-in-eu/307995) · [TechCrunch](https://techcrunch.com/2024/03/01/apple-reverses-decision-about-blocking-web-apps-on-iphones-in-the-eu/)
- Parts de marché mobile au Bénin, juillet 2026 : [StatCounter](https://gs.statcounter.com/os-market-share/mobile/benin)
- Régions Neon : [Neon Docs](https://neon.com/docs/introduction/regions) · latence et démarrage à froid : [Neon Docs](https://neon.com/docs/connect/connection-latency)
- Code du numérique du Bénin, loi n° 2017-20, Livre 5 : [APDP](https://archive.apdp.bj/lois/la-loi-n-2017-20-portant-code-du-numerique-en-republique-du-benin/) · [texte intégral, AFAPDP](https://www.afapdp.org/wp-content/uploads/2018/06/Benin-Loi-2017-20-Portant-code-du-numerique-en-Republique-du-Benin.pdf) · formalités préalables : [Fiche pratique APDP](https://archive.apdp.bj/wp-content/uploads/2021/11/Fiche.Pratique.Mise-en-conformite_Pt_OK_Validee.pdf)
