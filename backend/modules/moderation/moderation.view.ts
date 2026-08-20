/**
 * Page de moderation, rendue par le serveur.
 *
 * Aucun JavaScript, aucun style externe, aucun octet ajoute au paquet de
 * l'application : la moderation est un outil interne, utilise sur un ordinateur,
 * par une ou deux personnes. Tout ce qu'elle ferait cote client, un formulaire le
 * fait deja - et un formulaire fonctionne sur une connexion qui coupe.
 *
 * Le contenu affiche vient de personnes. Il est **echappe sans exception** : c'est
 * le seul endroit du produit ou du texte ecrit par quelqu'un est rendu en HTML, et
 * un oubli ici donnerait a n'importe quel compte l'execution de script dans la
 * page de moderation - c'est-a-dire dans la seule session qui peut tout.
 */

import { assessSaturation, MAX_OLDEST_HOURS, MAX_OPEN_ITEMS } from './saturation.js'
import type { QueueItem } from './moderation.service.js'

const ESCAPES = new Map<string, string>([
  ['&', '&amp;'],
  ['<', '&lt;'],
  ['>', '&gt;'],
  ['"', '&quot;'],
  ["'", '&#39;'],
])

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ESCAPES.get(character) as string)
}

function hours(value: number): string {
  return value < 1 ? `${Math.round(value * 60)} min` : `${Math.round(value)} h`
}

const TITRES: Record<QueueItem['origin'], string> = {
  crise: 'Signal de crise',
  signalement: 'Signalement',
  relecture: 'Réponse à relire',
}

function form(action: string, label: string): string {
  // Chaque action est un formulaire POST : un lien serait rejoue par le
  // prechargement du navigateur, et un contenu se masquerait tout seul.
  return `<form method="post" action="${action}"><button type="submit">${label}</button></form>`
}

function actions(item: QueueItem): string {
  const cible =
    item.targetKind === 'entree'
      ? `/api/moderation/entree/${encodeURIComponent(item.targetId)}`
      : `/api/moderation/reponse/${encodeURIComponent(item.targetId)}`

  // Une relecture ne se « marque traitee » pas : une reponse laissee en revue n'a
  // rien de traite, elle n'est simplement jamais arrivee a son destinataire. Les
  // deux seules sorties sont de la transmettre ou de la masquer.
  if (item.origin === 'relecture') {
    return `<div class="actions">
      ${form(`${cible}/publier`, 'Transmettre')}
      ${form(`${cible}/masquer`, 'Masquer')}
    </div>`
  }

  const base = `/api/moderation/${item.origin}/${encodeURIComponent(item.id)}`
  const surLaCible =
    item.status !== null
      ? `${form(`${cible}/masquer`, 'Masquer')}${form(`${cible}/publier`, 'Publier')}`
      : ''

  return `<div class="actions">
    ${surLaCible}
    ${form(`${base}/traite`, 'Marquer traité')}
  </div>`
}

function card(item: QueueItem): string {
  const contenu =
    item.body === null
      ? `<p class="absent">Contenu absent — purgé ou déjà supprimé. La ligne reste dans la file : ce qui n'a jamais été relu ne doit pas disparaître du compteur.</p>`
      : `<pre>${escapeHtml(item.body)}</pre>`

  return `<article class="item">
    <h2>${TITRES[item.origin]} — ${escapeHtml(item.targetKind)}</h2>
    <p class="meta">Ouvert le ${item.openedAt.toISOString()} · statut ${escapeHtml(item.status ?? 'inconnu')}</p>
    <p class="reason">${escapeHtml(item.reason)}</p>
    ${contenu}
    ${actions(item)}
  </article>`
}

const STYLE = `
  :root { color-scheme: light dark }
  body { font: 16px/1.5 system-ui, sans-serif; margin: 0 auto; padding: 24px; max-width: 46rem }
  h1 { font-size: 1.3rem }
  .item { border: 1px solid currentColor; border-radius: 12px; padding: 16px; margin-bottom: 16px }
  .item h2 { font-size: 1rem; margin: 0 0 4px }
  .meta, .reason { margin: 0 0 8px; font-size: .9rem }
  pre { white-space: pre-wrap; word-break: break-word; padding: 12px; border: 1px solid currentColor; border-radius: 8px }
  .actions { display: flex; gap: 8px; flex-wrap: wrap }
  button { min-height: 40px; padding: 8px 16px; font: inherit; cursor: pointer }
  .saturation { border: 2px solid currentColor; border-radius: 12px; padding: 16px; margin-bottom: 24px }
  .vide { opacity: .8 }
`

export function renderQueue(items: readonly QueueItem[], now: Date): string {
  const saturation = assessSaturation(
    items.map((item) => item.openedAt),
    now
  )

  const bandeau = saturation.saturated
    ? `<section class="saturation">
        <h2>File saturée</h2>
        <p>Au-delà de ${MAX_OPEN_ITEMS} éléments ouverts ou de ${MAX_OLDEST_HOURS} h d'ancienneté,
        la conduite décidée à froid est de <strong>suspendre les nouvelles inscriptions</strong>
        jusqu'à ce que la file redescende — plutôt que de laisser le retard s'installer (D-005).</p>
      </section>`
    : ''

  const corps =
    items.length === 0 ? `<p class="vide">Rien à relire.</p>` : items.map(card).join('\n')

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Modération — Lueur</title>
    <style>${STYLE}</style>
  </head>
  <body>
    <h1>Modération</h1>
    <p class="meta">${saturation.open} ouvert(s) · plus ancien : ${hours(saturation.oldestHours)}</p>
    ${bandeau}
    ${corps}
  </body>
</html>`
}
