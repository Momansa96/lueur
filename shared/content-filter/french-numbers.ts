/**
 * Nombres francais ecrits en toutes lettres, ramenes a leurs chiffres.
 *
 * Sert au seul filtrage des coordonnees : « zero un quatre-vingt-dix-sept douze
 * trente-quatre cinquante-six » est un numero de telephone, et une expression
 * reguliere sur des chiffres ne le voit pas. C'est la forme d'evitement la plus
 * simple, donc la premiere a apparaitre.
 *
 * La table est construite plutot que recopiee : cent lignes ecrites a la main se
 * trompent quelque part, et l'erreur ne se verrait que sur le numero qu'elle
 * laisse passer.
 *
 * Seule la numeration de France est couverte (soixante-dix, quatre-vingt-dix),
 * qui est celle du Benin. Septante et nonante ne sont pas reconnus.
 */

const UNITS = [
  'zero',
  'un',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
] as const

const TEN_TO_SIXTEEN = ['dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'] as const

const TENS = new Map<number, string>([
  [2, 'vingt'],
  [3, 'trente'],
  [4, 'quarante'],
  [5, 'cinquante'],
  [6, 'soixante'],
])

/** Toutes les facons d'ecrire `value`, en mots separes par des espaces. */
function spellings(value: number): string[] {
  if (value <= 16) {
    return [(value < 10 ? UNITS[value] : TEN_TO_SIXTEEN[value - 10]) as string]
  }
  if (value <= 19) return [`dix ${UNITS[value - 10] as string}`]

  if (value < 70) {
    const tens = TENS.get(Math.floor(value / 10)) as string
    const unit = value % 10
    if (unit === 0) return [tens]
    // « vingt et un » et « vingt-un » circulent tous les deux ; on accepte les deux
    // plutot que de decider laquelle est correcte - le but est de reconnaitre, pas
    // de corriger.
    if (unit === 1) return [`${tens} et un`, `${tens} un`]
    return [`${tens} ${UNITS[unit] as string}`]
  }

  if (value < 80) {
    const rest = spellings(value - 60)
    return rest.flatMap((form) =>
      value === 71 ? [`soixante et ${form}`, `soixante ${form}`] : [`soixante ${form}`]
    )
  }

  if (value === 80) return ['quatre vingt', 'quatre vingts']
  return spellings(value - 80).map((form) => `quatre vingt ${form}`)
}

/** Clef de recherche : lettres seules, comme le texte condense a l'analyse. */
function key(form: string): string {
  return form.replaceAll(' ', '')
}

/**
 * Formes ecrites vers leur valeur.
 *
 * La table ne dit rien de l'ordre de lecture : c'est l'appelant qui doit essayer
 * la plus longue sequence d'abord, sans quoi « quatre vingt dix sept » se lit 90
 * puis 7 au lieu de 97 - et le numero de telephone reconstitue devient faux.
 */
export const NUMBER_WORDS: ReadonlyMap<string, number> = new Map(
  Array.from({ length: 100 }, (_unused, value) => value).flatMap((value) =>
    spellings(value).map((form) => [key(form), value] as const)
  )
)

/** Nombre de mots de la plus longue forme reconnue (« quatre vingt dix sept »). */
export const LONGEST_NUMBER_WORDS = 4
