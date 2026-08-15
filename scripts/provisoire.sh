#!/usr/bin/env bash
#
# Inventaire des marqueurs PROVISOIRE_.
#
# Chaque dependance a une action humaine (docs/ACTIONS_MANUELLES.md) est codee avec
# une valeur provisoire surmontee d'un marqueur `PROVISOIRE_<SUJET>`. Ce script est
# ce qui empeche le provisoire d'atteindre la production.
#
#   - sur develop : il liste ce qui reste et sort en succes. C'est l'inventaire de ce
#     qui est encore a obtenir, tenu a jour tout seul, sans tableau a la main.
#   - sur la branche de production : il echoue s'il reste un seul marqueur, en
#     nommant precisement ce qui manque.
#
# Le mode strict s'active par la variable STRICT=1, positionnee par la CI sur main.
#
# Usage : scripts/provisoire.sh          (inventaire, sortie 0)
#         STRICT=1 scripts/provisoire.sh (bloquant s'il reste un marqueur)

set -euo pipefail

cd "$(dirname "$0")/.."

# Les cibles sont nommees explicitement : docs/ decrit les marqueurs et en contient
# donc legitimement, sans qu'ils bloquent quoi que ce soit.
TARGETS=()
for directory in src backend shared; do
  [ -d "$directory" ] && TARGETS+=("$directory")
done

if [ ${#TARGETS[@]} -eq 0 ]; then
  echo "Aucune cible de code a inspecter."
  exit 0
fi

# Le script se contient lui-meme la chaine recherchee : la couper evite qu'il se
# signale tout seul si un jour il vit sous une des cibles.
PATTERN="PROVISOIRE""_"

MATCHES=$(grep -rn --exclude-dir=node_modules --exclude-dir=dist "$PATTERN" "${TARGETS[@]}" || true)

if [ -z "$MATCHES" ]; then
  echo "Aucun marqueur provisoire dans ${TARGETS[*]}."
  exit 0
fi

COUNT=$(printf '%s\n' "$MATCHES" | wc -l | tr -d ' ')

echo "Marqueurs provisoires restants : $COUNT"
echo
printf '%s\n' "$MATCHES"
echo
echo "Chacun renvoie a une action de docs/ACTIONS_MANUELLES.md."

if [ "${STRICT:-0}" = "1" ]; then
  echo
  echo "ECHEC : ces valeurs ne doivent pas atteindre la production."
  echo "Obtenir l'action correspondante, remplacer la valeur, retirer le marqueur et"
  echo "mettre a jour la ligne « Fait le » dans docs/ACTIONS_MANUELLES.md, dans le meme commit."
  exit 1
fi

echo "Non bloquant hors production."
