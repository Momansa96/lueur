/**
 * Ce que l'appareil retient d'un compte : un drapeau, rien d'autre.
 *
 * Le jeton de session vit dans un cookie httpOnly, hors de portee de tout script
 * de la page. Garder ici un identifiant servant aussi de preuve d'identite serait
 * le defaut §2.4 de la revue : IndexedDB est lisible par n'importe quel
 * JavaScript, et un tel secret ne serait ni revocable ni expirable.
 *
 * Ce drapeau ne prouve donc rien. Il evite seulement de proposer « creer un
 * compte » a quelqu'un qui en a deja un ; l'autorite reste au serveur.
 */

import { readPreference, writePreference } from './preferences'
import type { OpenOptions } from './database'

const ACCOUNT_KEY = 'account'

export type LocalAccount = {
  /** Ce navigateur a deja cree ou retrouve un compte. */
  linked: boolean
}

export const DEFAULT_ACCOUNT: LocalAccount = { linked: false }

export async function readLocalAccount(options?: OpenOptions): Promise<LocalAccount> {
  const stored = await readPreference<Partial<LocalAccount>>(ACCOUNT_KEY, options)
  return { linked: stored?.linked ?? DEFAULT_ACCOUNT.linked }
}

export async function writeLocalAccount(
  account: LocalAccount,
  options?: OpenOptions
): Promise<void> {
  await writePreference(ACCOUNT_KEY, account, options)
}
