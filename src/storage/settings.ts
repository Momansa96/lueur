/**
 * Reglages locaux. Aucun ne quitte l'appareil.
 *
 * **Le rappel n'est pas implemente.** Ces trois champs sont ecrits et relus, mais
 * aucun ecran ne s'en sert : le mecanisme arrive au jalon 5. Le reglage est reste
 * en place depuis le jalon 1 parce qu'il est persiste, et l'ecran des reglages dit
 * desormais la verite plutot que d'annoncer un rappel qui ne vient pas.
 *
 * Quand il existera, il sera purement local : declenche a l'ouverture de
 * l'application, pas par notification systeme. Ce n'est pas un pis-aller
 * technique, c'est le mecanisme retenu pour le MVP - il fonctionne partout, y
 * compris sur iOS non installe, la ou le Web Push est inaccessible.
 */

import { readPreference, writePreference } from './preferences'
import type { OpenOptions } from './database'

const SETTINGS_KEY = 'settings'

/** 0 = dimanche, conforme a `Date.prototype.getDay`. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  0: 'Dimanche',
  1: 'Lundi',
  2: 'Mardi',
  3: 'Mercredi',
  4: 'Jeudi',
  5: 'Vendredi',
  6: 'Samedi',
}

export type Settings = {
  /** L'accueil et le disclaimer ont ete vus au moins une fois. */
  onboarded: boolean
  reminder: {
    enabled: boolean
    /** Heure locale, 0-23. */
    hour: number
    days: Weekday[]
  }
}

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  reminder: {
    // Desactive par defaut. Une application de sante mentale qui commence par
    // s'inviter d'elle-meme prend une place qu'on ne lui a pas donnee ; c'est a la
    // personne d'ouvrir cette porte.
    enabled: false,
    hour: 20,
    days: [1, 2, 3, 4, 5, 6, 0],
  },
}

export async function readSettings(options?: OpenOptions): Promise<Settings> {
  const stored = await readPreference<Partial<Settings>>(SETTINGS_KEY, options)
  if (stored === undefined) return DEFAULT_SETTINGS

  // Fusion explicite plutot que recopie de champs : une preference ecrite par une
  // version anterieure, a laquelle il manque une cle ajoutee depuis, doit rester
  // lisible et completee par le defaut plutot que rendre l'objet invalide.
  return {
    onboarded: stored.onboarded ?? DEFAULT_SETTINGS.onboarded,
    reminder: {
      enabled: stored.reminder?.enabled ?? DEFAULT_SETTINGS.reminder.enabled,
      hour: stored.reminder?.hour ?? DEFAULT_SETTINGS.reminder.hour,
      days: stored.reminder?.days ?? DEFAULT_SETTINGS.reminder.days,
    },
  }
}

export async function writeSettings(settings: Settings, options?: OpenOptions): Promise<void> {
  await writePreference(SETTINGS_KEY, settings, options)
}
