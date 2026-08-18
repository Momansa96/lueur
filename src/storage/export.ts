/**
 * Export des donnees locales.
 *
 * C'est le seul filet de securite contre la perte de l'appareil : il n'existe
 * aucune copie serveur du journal ni de l'humeur (D-001), et le code de recuperation
 * ne les rend pas. Sans export, changer de telephone signifie tout perdre.
 *
 * Contrepartie a dire clairement a l'utilisateur, et non dans les CGU : le fichier
 * produit sort du perimetre de l'application. Il n'est plus protege par elle, et il
 * contient en clair ce que la personne a ecrit de plus intime.
 */

import { readAllCheckins } from './mood'
import { readEntries } from './journal'
import { readSettings } from './settings'
import type { OpenOptions } from './database'
import type { MoodCheckin } from './mood'
import type { JournalEntry } from './journal'

/**
 * Version du format d'export, independante de la version du schema local.
 *
 * Un fichier exporte aujourd'hui doit rester interpretable par une version
 * ulterieure de l'application : sans ce numero, une reimportation future devrait
 * deviner la structure.
 */
export const EXPORT_FORMAT_VERSION = 1

export type ExportPayload = {
  format: 'lueur-export'
  formatVersion: number
  exportedAt: string
  /** Fuseau au moment de l'export : sans lui, les jours locaux sont ininterpretables. */
  timeZone: string
  moodCheckins: MoodCheckin[]
  journalEntries: JournalEntry[]
  settings: Awaited<ReturnType<typeof readSettings>>
}

/**
 * Rassemble la totalite des donnees locales.
 *
 * `readEntries` est appele sans limite : un export partiel serait pire qu'une
 * absence d'export, puisqu'il donnerait la certitude trompeuse d'avoir tout sauve.
 */
export async function buildExport(
  instant: Date = new Date(),
  options?: OpenOptions & { timeZone?: string }
): Promise<ExportPayload> {
  const [moodCheckins, journalEntries, settings] = await Promise.all([
    readAllCheckins(options),
    readEntries(options),
    readSettings(options),
  ])

  return {
    format: 'lueur-export',
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: instant.toISOString(),
    timeZone: options?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    moodCheckins,
    journalEntries,
    settings,
  }
}

export function serializeExport(payload: ExportPayload): string {
  return JSON.stringify(payload, null, 2)
}

export function exportFileName(payload: ExportPayload): string {
  return `lueur-${payload.exportedAt.slice(0, 10)}.json`
}
