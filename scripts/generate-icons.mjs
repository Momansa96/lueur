/*
 * Genere les icones PNG de la PWA.
 *
 * Ces icones sont versionnees, mais elles sont produites par ce script plutot que
 * dessinees a la main : c'est ce qui permet de changer la couleur du theme sans
 * rouvrir un editeur d'image, et de savoir avec quoi elles ont ete faites.
 *
 * Usage : node scripts/generate-icons.mjs
 *
 * Le dessin est volontairement plat - un disque centre sur un fond uni. Aucun
 * degrade : c'est une contrainte de conception du projet, pas un choix esthetique.
 */

import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUTPUT_DIRECTORY = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icones')

const BACKGROUND = [0x14, 0x17, 0x1c]
const GLOW = [0xe8, 0xc7, 0x7a]

/** Rayon du disque, en fraction du cote. Reste dans la zone sure des icones maskable. */
const GLOW_RADIUS_RATIO = 0.28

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
  const radius = size * GLOW_RADIUS_RATIO
  // Une scanline PNG commence par son octet de filtre, ici 0 (aucun filtre).
  const raw = Buffer.alloc(size * (size * 3 + 1))

  let offset = 0
  for (let y = 0; y < size; y += 1) {
    raw[offset] = 0
    offset += 1
    for (let x = 0; x < size; x += 1) {
      const distance = Math.hypot(x - center, y - center)
      const color = distance <= radius ? GLOW : BACKGROUND
      raw[offset] = color[0]
      raw[offset + 1] = color[1]
      raw[offset + 2] = color[2]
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
