/**
 * Le jour de partage, declare par le client.
 *
 * Le quota quotidien se compte dans le fuseau de la personne, jamais en UTC. Le
 * serveur ne connait pas ce fuseau : c'est le client qui envoie son jour local, et
 * c'est donc une valeur qu'on ne peut pas croire sur parole.
 *
 * Ce que la verification obtient : la planete s'etend de UTC-12 a UTC+14, donc un
 * jour local reel ne s'ecarte jamais de plus d'un jour de la date UTC du serveur.
 * Un client qui mentirait ne gagne au mieux qu'une journee de decalage — soit
 * exactement ce que le fuseau le plus extreme lui accorderait de toute facon. Sans
 * cette borne, il suffirait d'annoncer une date de 2027 pour partager sans limite.
 */

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** Jour local recevable, ou `null`. */
export function parseSharedDay(value: unknown, now: Date): string | null {
  if (typeof value !== 'string' || !DAY_PATTERN.test(value)) return null

  const declared = Date.parse(`${value}T00:00:00Z`)
  if (Number.isNaN(declared)) return null
  // Le format seul ne suffit pas : `2026-02-30` passe le motif et n'existe pas.
  if (new Date(declared).toISOString().slice(0, 10) !== value) return null

  const reference = Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`)
  const ecart = Math.abs(declared - reference) / 86_400_000
  return ecart <= 1 ? value : null
}
