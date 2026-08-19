/**
 * Point d'entree Vercel.
 *
 * Seul endroit qui lit l'environnement et assemble les dependances reelles : le
 * reste du backend les recoit, ce qui permet aux tests d'eprouver le meme code
 * sans base ni variables.
 *
 * Vercel reutilise une instance chaude pour plusieurs requetes : l'application et
 * le pool sont donc construits au niveau du module, pas par requete.
 */

import { getPool } from '../backend/data/pool'
import { readConfig } from '../backend/config/env'
import { createApp } from '../backend/app'
import { FRENCH_WORDS } from '../backend/modules/accounts/wordlist'

export default createApp({
  pool: getPool(),
  words: FRENCH_WORDS,
  secureCookies: readConfig().production,
})
