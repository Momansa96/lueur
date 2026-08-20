/**
 * Purge du contenu partage, en ligne de commande.
 *
 * `npm run purge`. **Rien ne la declenche toute seule aujourd'hui** : la brancher
 * sur une tache planifiee est une modification du deploiement de production, donc
 * une decision a prendre, pas un effet de bord d'un commit. Elle est ecrite,
 * testee et rejouable a la main d'ici la — voir docs/DEPLOIEMENT.md.
 *
 * Sort en code 1 sur echec, et dit ce qu'elle a supprime : une purge silencieuse
 * ne se verifie pas.
 */

import { getPool, closePool } from '../../data/pool.js'
import { SHARED_RETENTION_DAYS, purgeSharedContent } from './purge.js'

async function main(): Promise<void> {
  const rapport = await purgeSharedContent(getPool())
  console.log(
    `Purge a ${SHARED_RETENTION_DAYS} jours : ${rapport.entrees} entree(s) et ` +
      `${rapport.reponses} reponse(s) supprimees. Aucun compte touche.`
  )
}

main()
  .catch((cause: unknown) => {
    console.error('LUEUR_PURGE_ECHEC', cause)
    process.exitCode = 1
  })
  .finally(() => closePool())
