/**
 * Configuration lue depuis l'environnement.
 *
 * Tout manque de configuration echoue au demarrage, bruyamment. Un backend qui
 * demarre sans base et repond 500 a la premiere requete coute plus cher a
 * diagnostiquer qu'un demarrage refuse avec le nom de la variable manquante.
 */

function required(name: string): string {
  const value = process.env[name]
  if (value === undefined || value.trim() === '') {
    throw new Error(`LUEUR_CONFIG_MANQUANTE ${name}`)
  }
  return value
}

export type Config = {
  databaseUrl: string
  /** Les cookies de session ne partent en Secure qu'en HTTPS reel. */
  production: boolean
}

export function readConfig(): Config {
  return {
    databaseUrl: required('DATABASE_URL'),
    production: process.env['NODE_ENV'] === 'production',
  }
}
