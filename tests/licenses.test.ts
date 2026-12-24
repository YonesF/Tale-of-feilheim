/**
 * Tests for the third-party licences (T-020): every font in src/styles/fonts/ is listed in public/licenses/README.txt
 * under its own family, with the licence its file declares, and that licence's text ships in public/licenses/ (which
 * Vite copies into every build). Nothing in public/licenses/ is left unlisted.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';

const FONTS = new URL('../src/styles/fonts/', import.meta.url);
const LICENSES = new URL('../public/licenses/', import.meta.url);
const README = readFileSync(new URL('README.txt', LICENSES), 'utf8');
const BLOCKS = README.split(/\n\s*\n/);

/** WOFF2's known-table tags, by the index its table directory stores (WOFF2 spec, 5.1). */
const TAGS = 'cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG  sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill'
  .match(/.{4}\s?/g)!
  .map((t) => t.slice(0, 4));

interface FontNames {
  copyright: string;
  family: string;
  licenseUrl: string;
}

/** Reads a WOFF2 font's copyright (name ID 0), family (1) and licence URL (14) from its name table. */
function fontNames(buf: Buffer): FontNames {
  assert.equal(buf.toString('latin1', 0, 4), 'wOF2');
  const numTables = buf.readUInt16BE(12);
  const compressed = buf.readUInt32BE(20);
  let p = 48;
  const base128 = (): number => {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      const b = buf[p++];
      v = v * 128 + (b & 127);
      if (!(b & 128)) return v;
    }
    throw new Error('bad UIntBase128');
  };
  const tables: Array<{ tag: string; length: number }> = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buf[p++];
    let tag = TAGS[flags & 63];
    if ((flags & 63) === 63) {
      tag = buf.toString('latin1', p, p + 4);
      p += 4;
    }
    const version = flags >> 6;
    const original = base128();
    const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0;
    tables.push({ tag, length: transformed ? base128() : original });
  }
  const data = brotliDecompressSync(buf.subarray(p, p + compressed));
  let offset = 0;
  let name: Buffer | undefined;
  for (const t of tables) {
    if (t.tag === 'name') name = data.subarray(offset, offset + t.length);
    offset += t.length;
  }
  assert.ok(name, 'the font has a name table');
  const found = new Map<number, string>();
  const strings = name.readUInt16BE(4);
  for (let i = 0; i < name.readUInt16BE(2); i++) {
    const r = 6 + i * 12;
    const platform = name.readUInt16BE(r);
    const id = name.readUInt16BE(r + 6);
    if (found.has(id) || (platform !== 0 && platform !== 3)) continue;
    const at = strings + name.readUInt16BE(r + 10);
    found.set(id, Buffer.from(name.subarray(at, at + name.readUInt16BE(r + 8))).swap16().toString('utf16le'));
  }
  return { copyright: found.get(0) ?? '', family: found.get(1) ?? '', licenseUrl: found.get(14) ?? '' };
}

const fonts = readdirSync(FONTS).filter((f) => f.endsWith('.woff2'));

/** The project's own typeface (T-174): drawn in scripts/art/typeface.ts, so it has no licence of someone else's to ship. */
const OWN = 'oathstone.woff2';

test('every font names its licence in public/licenses/README.txt, and that licence text ships', () => {
  assert.equal(fonts.length, 7);
  const own = fontNames(readFileSync(new URL(OWN, FONTS)));
  assert.deepEqual([own.family, own.copyright], ['Oathstone', 'Made for Tale of Feiliheim']);
  assert.ok(BLOCKS.some((b) => b.startsWith('Oathstone (') && b.includes(OWN) && b.includes('Made in this project')), 'README.txt says who made it');
  for (const file of fonts.filter((f) => f !== OWN)) {
    const font = fontNames(readFileSync(new URL(file, FONTS)));
    const block = BLOCKS.find((b) => b.includes(file));
    assert.ok(block, `${file} is listed in README.txt`);
    assert.ok(block.startsWith(font.family + ' ('), `${file} is listed under its family, ${font.family}`);
    const text = block.match(/see (\S+\.txt)/)?.[1];
    assert.ok(text && existsSync(new URL(text, LICENSES)), `${file}'s licence text ${text} is in public/licenses/`);
    const licence = readFileSync(new URL(text, LICENSES), 'utf8');
    if (/scripts\.sil\.org\/OFL|openfontlicense\.org/.test(font.licenseUrl)) {
      assert.match(block, /Licence: SIL Open Font License 1\.1/);
      assert.ok(licence.includes('SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007'), `${text} is the OFL 1.1`);
      // The OFL's notice is the font's own copyright line, and a Reserved Font Name would forbid renamed subsets.
      assert.equal(licence.split('\n')[0], font.copyright, `${text} carries ${file}'s copyright line`);
      assert.ok(block.includes(font.copyright), `README.txt quotes ${file}'s copyright line`);
      assert.doesNotMatch(licence.split('\n').slice(0, 3).join('\n'), /Reserved Font Name/);
    } else if (/creativecommons\.org\/licenses\/zero\/1\.0/.test(font.licenseUrl)) {
      assert.match(block, /Licence: Creative Commons Zero \(CC0\) 1\.0 Universal/);
      assert.ok(licence.includes('CC0 1.0 Universal'), `${text} is the CC0 1.0 legal code`);
    } else assert.fail(`${file} declares a licence this test does not know: "${font.licenseUrl}"`);
  }
});

test('public/licenses/ holds only listed licence texts, and README.txt lists only fonts that exist', () => {
  for (const text of readdirSync(LICENSES).filter((f) => f !== 'README.txt')) {
    assert.ok(README.includes(`see ${text}`), `${text} is referenced by README.txt`);
  }
  for (const listed of README.match(/[\w-]+\.woff2/g) ?? []) {
    assert.ok(fonts.includes(listed), `${listed} in README.txt exists in src/styles/fonts/`);
  }
});
