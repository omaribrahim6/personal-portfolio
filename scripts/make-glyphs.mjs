// Writes app/machine/glyphs.json: the outlines the 3D letters are cut from.
//
//   npm install --no-save opentype.js
//   node scripts/make-glyphs.mjs path/to/DelaGothicOne-Regular.ttf
//
// The font is Dela Gothic One (SIL Open Font License), the same one next/font serves for the headings,
// so a 3D letter lands exactly on the letter of real text it stands in for. Only the glyphs the site
// uses are kept: the whole font is 2 MB, mostly kanji.
import { readFileSync, writeFileSync } from 'node:fs'
import opentype from 'opentype.js'

const KEEP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,!?&@#%$*+=<>()/:;’-_★'
const [file] = process.argv.slice(2)
if (!file) throw new Error('Pass the path to DelaGothicOne-Regular.ttf')

const data = readFileSync(file)
const font = opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))
const glyphs = {}
for (const char of KEEP) {
  const glyph = font.charToGlyph(char)
  if (!glyph.index) continue
  // SVG-like commands in font units, y up: [command, ...numbers].
  const path = glyph.path.commands.map(({ type, x, y, x1, y1, x2, y2 }) =>
    type === 'Z' ? ['Z'] : type === 'Q' ? ['Q', x1, y1, x, y] : type === 'C' ? ['C', x1, y1, x2, y2, x, y] : [type, x, y])
  glyphs[char] = { advance: glyph.advanceWidth, path }
}
const out = { unitsPerEm: font.unitsPerEm, ascender: font.ascender, descender: font.descender, glyphs }
writeFileSync('app/machine/glyphs.json', JSON.stringify(out))
console.log(Object.keys(glyphs).length, 'glyphs', { em: font.unitsPerEm, ascender: font.ascender, descender: font.descender })
