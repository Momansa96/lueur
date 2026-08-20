/**
 * Textes legaux, versionnes.
 *
 * **La version fait partie du consentement.** L'article 7.1 du RGPD, repris par la
 * loi beninoise 2017-20, met la charge de la preuve sur le responsable de
 * traitement : un consentement non enregistre n'existe pas, meme s'il a ete donne.
 * Et sans version enregistree, on ne sait pas *a quoi* la personne a consenti.
 *
 * Regle a tenir : **toute modification de fond incremente la version**, et une
 * version incrementee redemande le consentement. Une correction de faute de frappe
 * ne l'incremente pas ; un changement de ce qui est collecte, conserve ou partage,
 * si. Dans le doute, incrementer - redemander coute un ecran, ne pas redemander
 * coute la conformite.
 *
 * Les mentions de l'editeur ne sont **pas** dans les documents consentis : elles
 * changent (adresse, contact) sans que ce a quoi on consent change. Les melanger
 * forcerait un reconsentement general a chaque changement d'adresse.
 */

export type LegalSection = {
  readonly title: string
  readonly paragraphs: readonly string[]
}

export type LegalDocumentId = 'cgu' | 'confidentialite'

export type LegalDocument = {
  readonly id: LegalDocumentId
  readonly title: string
  /** Increment a chaque modification de fond. Enregistre avec le consentement. */
  readonly version: string
  readonly updatedAt: string
  readonly summary: string
  readonly sections: readonly LegalSection[]
}

const CGU: LegalDocument = {
  id: 'cgu',
  title: 'Conditions d’utilisation',
  version: '1.0',
  updatedAt: '2026-08-20',
  summary:
    'Ce que Lueur fait, ce qu’elle ne fait pas, et ce qu’on attend de toi si tu réponds à quelqu’un.',
  sections: [
    {
      title: 'Ce qu’est Lueur, et ce qu’elle n’est pas',
      paragraphs: [
        'Lueur est un espace où tu peux noter comment va ta journée, écrire pour toi, et — si tu le décides — partager une note avec d’autres personnes qui traversent quelque chose.',
        'Lueur n’est pas un service de soin. Personne ici n’est médecin, psychologue ou soignant, et rien de ce que tu y lis n’est un avis médical. Les personnes qui répondent sont des gens comme toi.',
        'Lueur n’est pas un service d’urgence. Si tu es en danger maintenant, l’écran « Parler à quelqu’un » donne les numéros de structures au Bénin, avec les heures où l’on décroche. Il est accessible en permanence, sans compte.',
      ],
    },
    {
      title: 'Qui peut utiliser Lueur',
      paragraphs: [
        'Il faut avoir 18 ans révolus pour créer un compte et utiliser le cercle.',
        'Ce n’est pas une précaution administrative : le cercle met des adultes en relation sans qu’aucun professionnel ne supervise les échanges, et nous n’avons pas les moyens d’encadrer un mineur en difficulté. Le journal, lui, reste sur ton téléphone et n’implique personne d’autre.',
      ],
    },
    {
      title: 'Ton compte et ton code',
      paragraphs: [
        'Un compte ne demande ni nom, ni adresse, ni téléphone. Il est identifié par un code de six mots, affiché une seule fois au moment de la création.',
        'Ce code est la seule façon de retrouver ton compte. Nous ne pouvons pas te le renvoyer : nous n’en gardons qu’une empreinte, pas le code lui-même. Si tu le perds, le compte et l’historique du cercle sont perdus avec lui, définitivement.',
        'Ton journal et ton humeur, eux, ne dépendent pas du compte : ils sont sur ce téléphone et n’en sortent pas. Changer de téléphone, ou effacer les données du navigateur, les efface aussi. L’écran des réglages permet de les exporter dans un fichier.',
      ],
    },
    {
      title: 'Ce que tu peux partager',
      paragraphs: [
        'Partager une note est un geste explicite : tu choisis l’entrée, tu vois le texte exact qui part, et tu confirmes. Une note partagée ne peut pas être retirée du cercle par toi-même ; elle en disparaît au bout de 90 jours, et supprimer ton compte l’efface immédiatement.',
        'Les coordonnées — numéro, lien, adresse, pseudonyme — ne passent pas. Le cercle est anonyme des deux côtés, et c’est ce qui le rend tenable. Un filtre automatique les repère avant l’envoi ; il ralentit, il n’empêche pas tout, et c’est pour cela que le signalement existe.',
        'Si ce que tu écris contient des signes de danger pour toi, la note n’est pas publiée : elle reste dans ton journal, sur ton téléphone, et les numéros d’aide s’affichent. Ce n’est pas un refus, et rien n’est envoyé à qui que ce soit.',
      ],
    },
    {
      title: 'Si tu réponds à quelqu’un',
      paragraphs: [
        'Répondre, c’est dire à quelqu’un que ce qu’il a écrit a été lu. Ce n’est pas conseiller, diagnostiquer, ni orienter vers un traitement.',
        'Les premières réponses de chaque nouvelle personne sont relues avant d’être transmises. Ce n’est pas de la défiance : c’est ce qui permet d’ouvrir le cercle sans laisser passer une réponse qui blesse.',
        'Ne donne jamais de coordonnées, ne propose pas de rencontre, ne demande pas d’argent. Une note reçoit au plus trois réponses, d’au plus trois personnes différentes : la place que tu prends est une place qu’une autre voix n’aura pas.',
      ],
    },
    {
      title: 'Signalement et modération',
      paragraphs: [
        'Chaque note et chaque réponse peuvent être signalées. Les signalements sont relus par une personne, aussi vite que possible.',
        'Une note ou une réponse peut être masquée. Un compte qui met d’autres personnes en danger peut être fermé, sans que son contenu partagé soit rendu à qui que ce soit.',
      ],
    },
    {
      title: 'Ce que nous ne garantissons pas',
      paragraphs: [
        'Lueur est fournie telle quelle. Le service peut être interrompu, ralenti, ou modifié.',
        'Nous ne garantissons pas qu’une note partagée recevra une réponse, ni dans quel délai. Personne n’est de garde.',
      ],
    },
    {
      title: 'Si ces conditions changent',
      paragraphs: [
        'Une modification de fond donne lieu à une nouvelle version, et ton accord est redemandé avant que tu puisses continuer à utiliser le cercle. La version que tu as acceptée et la date sont enregistrées.',
        'Tu peux retirer ton accord à tout moment en supprimant ton compte, depuis l’écran « Mon compte ». C’est immédiat et définitif.',
      ],
    },
    {
      title: 'Droit applicable',
      paragraphs: [
        'Ces conditions sont soumises au droit béninois, en particulier à la loi n° 2017-20 portant Code du numérique en République du Bénin.',
      ],
    },
  ],
}

const CONFIDENTIALITE: LegalDocument = {
  id: 'confidentialite',
  title: 'Politique de confidentialité',
  version: '1.0',
  updatedAt: '2026-08-20',
  summary:
    'Ce qui reste sur ton téléphone, ce qui part sur un serveur, combien de temps, et comment tout effacer.',
  sections: [
    {
      title: 'Le principe',
      paragraphs: [
        'Ton journal et tes humeurs ne quittent jamais ton téléphone. Ils sont enregistrés dans le navigateur, sur l’appareil, et aucun serveur n’en reçoit de copie.',
        'Seul ce que tu partages explicitement dans le cercle est envoyé. C’est une copie : l’original reste chez toi.',
      ],
    },
    {
      title: 'Ce qui reste sur ton téléphone',
      paragraphs: [
        'Tes check-ins d’humeur et tout leur historique. Tes entrées de journal, avec la question qui les a ouvertes. Tes réglages, dont l’heure de rappel. Un simple repère indiquant que ce navigateur a un compte.',
        'Rien de tout cela n’est lisible par nous, ni par personne d’autre que celui qui a accès à ton téléphone.',
      ],
    },
    {
      title: 'Ce qui est enregistré sur un serveur',
      paragraphs: [
        'Un identifiant de compte, sans nom ni adresse. Le début de ton code de récupération, en clair, pour retrouver le compte ; le reste du code sous forme d’empreinte, qui ne permet pas de le reconstituer.',
        'Le type de profil que tu as choisi. Les notes que tu as partagées et les réponses que tu as écrites. Les signalements que tu émets, les signaux de risque détectés automatiquement, et la version des documents que tu as acceptés avec la date.',
        'Notre hébergeur conserve des journaux techniques, qui peuvent contenir ton adresse IP. Nous ne nous en servons pas pour t’identifier et nous ne les relions pas à ton compte.',
      ],
    },
    {
      title: 'Sur quelle base',
      paragraphs: [
        'Sur ton consentement, donné à la création du compte, et retirable à tout moment en supprimant le compte.',
        'Aucune donnée n’est utilisée pour de la publicité, ni transmise à un tiers à des fins commerciales. Il n’y a ni mesure d’audience, ni traceur.',
      ],
    },
    {
      title: 'Combien de temps',
      paragraphs: [
        'Les notes partagées et les réponses sont supprimées au bout de 90 jours.',
        'Le compte est conservé tant que tu ne le supprimes pas. Sa suppression efface aussi les notes et réponses qui y sont rattachées.',
        'Deux traces survivent volontairement à la suppression du contenu qu’elles visent : les signalements et les signaux de risque, sans le texte concerné. Sans elles, il deviendrait impossible de savoir ce qui n’a jamais été relu.',
        'La preuve de ton consentement, elle, disparaît avec ton compte. Une fois qu’il ne reste plus rien de toi sur le serveur, il n’y a plus rien à justifier.',
      ],
    },
    {
      title: 'Qui y a accès',
      paragraphs: [
        'Les personnes chargées de la modération, qui lisent ce qui est signalé et ce que le filtre a repéré. Elles n’ont accès ni à ton journal, ni à tes humeurs — ces données ne sont pas sur le serveur.',
        'Nos hébergeurs, techniquement : l’application et le serveur sont hébergés par Vercel, la base de données par Neon, en Allemagne (région de Francfort). Tes notes partagées sont donc stockées hors du Bénin, dans un pays offrant un niveau de protection reconnu.',
      ],
    },
    {
      title: 'Tes droits, et comment les exercer',
      paragraphs: [
        'Accéder à tes données : l’écran des réglages exporte ton journal et tes humeurs dans un fichier ; l’écran du cercle affiche tout ce que tu as partagé et reçu.',
        'Les effacer : « Tout supprimer » dans les réglages efface les données de l’appareil ; « Supprimer mon compte » efface le compte et tout le contenu partagé. Les deux sont immédiats et définitifs.',
        'Retirer ton consentement : supprimer ton compte suffit, et cela demande le même nombre de gestes que de l’avoir donné. Aucune confirmation par courrier, aucune demande à formuler.',
        'Si un désaccord persiste, tu peux saisir l’Autorité de protection des données à caractère personnel (APDP) du Bénin.',
      ],
    },
    {
      title: 'Ce que tu peux perdre, et que nous ne pourrons pas te rendre',
      paragraphs: [
        'Si tu changes de téléphone, si tu effaces les données de ton navigateur, ou si ton navigateur les efface lui-même faute d’ouverture pendant une semaine sur iPhone : ton journal et tes humeurs disparaissent. Nous n’en avons aucune copie.',
        'Si tu perds ton code de six mots : le compte et l’historique du cercle sont perdus. Nous ne pouvons pas le retrouver ni le renvoyer.',
      ],
    },
    {
      title: 'Cookies',
      paragraphs: [
        'Un seul cookie est déposé, et uniquement si tu crées un compte : il porte ton jeton de session. Il est strictement nécessaire au fonctionnement, n’est pas lisible par les scripts de la page, et ne sert à rien d’autre.',
      ],
    },
    {
      title: 'Mineurs',
      paragraphs: [
        'Lueur n’est pas destinée aux personnes de moins de 18 ans. Si nous apprenons qu’un compte a été créé par un mineur, il est supprimé.',
      ],
    },
  ],
}

export const LEGAL_DOCUMENTS: readonly LegalDocument[] = [CGU, CONFIDENTIALITE]

export function legalDocument(id: LegalDocumentId): LegalDocument {
  const found = LEGAL_DOCUMENTS.find((document) => document.id === id)
  if (found === undefined) throw new Error(`Document legal inconnu : ${id}`)
  return found
}

/** Ce qui est envoye au serveur comme preuve : quel document, quelle version. */
export function consentPayload(): { document: LegalDocumentId; version: string }[] {
  return LEGAL_DOCUMENTS.map((document) => ({ document: document.id, version: document.version }))
}
