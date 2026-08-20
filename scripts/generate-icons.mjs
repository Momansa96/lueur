/*
 * Genere les icones PNG de la PWA.
 *
 * Ces icones sont versionnees, mais elles sont produites par ce script plutot que
 * dessinees a la main : c'est ce qui permet de changer la charte sans rouvrir un
 * editeur d'image, et de savoir avec quoi elles ont ete faites.
 *
 * Usage : node scripts/generate-icons.mjs
 *
 * Le dessin est celui de la marque (src/components/Logo.tsx) : un point de lumiere
 * entoure de trois arcs. Aucun degrade - c'est une contrainte de conception du
 * projet, pas un choix esthetique. Les aplats sont echantillonnes trois fois par
 * axe, faute de quoi les arcs seraient crenele sur un ecran dense.
 *
 * Le dessin tient dans la zone sure des icones maskable : rayon maximal 0,33 du
 * cote, la coupe la plus agressive commencant a 0,40.
 */

import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUTPUT_DIRECTORY = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icones')

// Les memes valeurs que le theme : --lueur-background, --lueur-glow et
// --lueur-calm. L'icone est le logo, pas une variante - une icone qui derive de la
// charte est une icone qu'on oublie de mettre a jour.
const BACKGROUND = [0x14, 0x16, 0x2b]
const GLOW = [0xe8, 0xb9, 0x6a]
const RING = [0x9b, 0x93, 0xc9]

/** En fraction du cote. */
const GLOW_RADIUS_RATIO = 0.13
const RING_RADIUS_RATIO = 0.3
const RING_WIDTH_RATIO = 0.058

/** Part de chaque tiers de cercle reellement tracee. Le reste est le vide entre
 *  deux presences : un anneau continu se lirait comme une cible. */
const ARC_FILL = 0.62
/** Meme orientation que le logo : l'ouverture est en bas. */
const ROTATION_DEGREES = -118
/** Trois echantillons par axe, soit neuf par pixel. */
const SAMPLES = 3

function colorAt(x, y, center, radii) {
  const dx = x - center
  const dy = y - center
  const distance = Math.hypot(dx, dy)

  if (distance <= radii.glow) return GLOW

  const half = radii.width / 2
  if (Math.abs(distance - radii.ring) <= half) {
    const angle = ((((Math.atan2(dy, dx) * 180) / Math.PI - ROTATION_DEGREES) % 360) + 360) % 360
    if (angle % 120 <= 120 * ARC_FILL) return RING
  }

  // Extremites arrondies : sans elles, les arcs se terminent au couteau, ce qui
  // durcit un dessin dont le sujet est une presence.
  for (let arc = 0; arc < 3; arc += 1) {
    for (const part of [0, ARC_FILL]) {
      const angle = ((arc + part) * 120 + ROTATION_DEGREES) * (Math.PI / 180)
      const endX = center + radii.ring * Math.cos(angle)
      const endY = center + radii.ring * Math.sin(angle)
      if (Math.hypot(x - endX, y - endY) <= half) return RING
    }
  }

  return BACKGROUND
}

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  }
  return value >>> 0
})

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(typeAndData))
  return Buffer.concat([length, typeAndData, crc])
}

function drawIcon(size) {
  const center = (size - 1) / 2
  const radii = {
    glow: size * GLOW_RADIUS_RATIO,
    ring: size * RING_RADIUS_RATIO,
    width: size * RING_WIDTH_RATIO,
  }
  // Une scanline PNG commence par son octet de filtre, ici 0 (aucun filtre).
  const raw = Buffer.alloc(size * (size * 3 + 1))

  let offset = 0
  for (let y = 0; y < size; y += 1) {
    raw[offset] = 0
    offset += 1
    for (let x = 0; x < size; x += 1) {
      const total = [0, 0, 0]
      for (let sy = 0; sy < SAMPLES; sy += 1) {
        for (let sx = 0; sx < SAMPLES; sx += 1) {
          const color = colorAt(
            x + (sx + 0.5) / SAMPLES - 0.5,
            y + (sy + 0.5) / SAMPLES - 0.5,
            center,
            radii
          )
          total[0] += color[0]
          total[1] += color[1]
          total[2] += color[2]
        }
      }
      const samples = SAMPLES * SAMPLES
      raw[offset] = Math.round(total[0] / samples)
      raw[offset + 1] = Math.round(total[1] / samples)
      raw[offset + 2] = Math.round(total[2] / samples)
      offset += 3
    }
  }

  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8 // profondeur : 8 bits par canal
  header[9] = 2 // type : couleur vraie, sans canal alpha
  header[10] = 0
  header[11] = 0
  header[12] = 0

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const ICONS = [
  { name: 'icone-192.png', size: 192 },
  { name: 'icone-512.png', size: 512 },
  { name: 'icone-maskable-512.png', size: 512 },
  // iOS ignore le manifest : cette taille est celle du lien apple-touch-icon.
  { name: 'icone-180.png', size: 180 },
]

mkdirSync(OUTPUT_DIRECTORY, { recursive: true })
for (const icon of ICONS) {
  writeFileSync(join(OUTPUT_DIRECTORY, icon.name), drawIcon(icon.size))
  console.log(`ecrit ${icon.name} (${icon.size}x${icon.size})`)
}
