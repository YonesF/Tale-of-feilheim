/**
 * Tests for what scripts/desktop.ts puts into the desktop game's package (T-130, D-110): the program's icon, details and
 * switches, and the search for private details that can stop a package.
 */
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { faviconImage } from '../scripts/art/icons.ts';
import { FUSES_OFF, readFuses, turnFusesOff } from '../scripts/lib/electron.ts';
import { SAID_ON_PURPOSE, findPrivateDetails, privateDetails } from '../scripts/lib/private-details.ts';
import { decodePNG } from '../scripts/lib/png-decode.ts';
import { ICON_SIZES, enlarge, iconGroup, iconImage, versionResource } from '../scripts/lib/win-resources.ts';

function folder(t: TestContext): string {
  const dir = mkdtempSync(join(tmpdir(), 'feiliheim-package-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
  return dir;
}

test('every size of the icon is the favicon with square pixels, and see-through where the favicon is', () => {
  const small = faviconImage();
  for (const size of ICON_SIZES) {
    const times = size / 16;
    assert.equal(times, Math.floor(times), `${size} px is a whole multiple of 16`);
    const data = iconImage(enlarge(small, times));
    const at = (x: number, y: number) => small.get(Math.floor(x / times), Math.floor(y / times));
    if (size === 256) {
      const png = decodePNG(data);
      assert.deepEqual([png.w, png.h], [256, 256]);
      const pixels = Buffer.from(png.data);
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) assert.equal(pixels.readUInt32BE((y * size + x) * 4), at(x, y) >>> 0, `256 px at ${x}, ${y}`);
      continue;
    }
    assert.deepEqual([data.readUInt32LE(0), data.readInt32LE(4), data.readInt32LE(8), data.readUInt16LE(14)], [40, size, size * 2, 32]);
    const mask = 40 + size * size * 4;
    const maskRow = Math.ceil(size / 32) * 4;
    assert.equal(data.length, mask + maskRow * size);
    let clear = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const row: number = size - 1 - y;
        const [b, g, r, a] = data.subarray(40 + (row * size + x) * 4);
        assert.equal(((r << 24) | (g << 16) | (b << 8) | a) >>> 0, at(x, y) >>> 0, `${size} px at ${x}, ${y}`);
        const hidden: boolean = Boolean(data[mask + row * maskRow + (x >> 3)] & (128 >> (x & 7)));
        assert.equal(hidden, a === 0);
        if (hidden) clear++;
      }
    }
    assert.ok(clear > 0 && clear < size * size);
  }
});

test('the icon’s directory names each image by its size, length and number', () => {
  const images = ICON_SIZES.map((size, i) => ({ size, data: Buffer.alloc(100 + i) }));
  const group = iconGroup(images);
  assert.deepEqual([group.readUInt16LE(0), group.readUInt16LE(2), group.readUInt16LE(4)], [0, 1, 6]);
  images.forEach(({ size, data }, i) => {
    const entry = group.subarray(6 + i * 14, 20 + i * 14);
    assert.deepEqual([entry[0] || 256, entry[1] || 256, entry.readUInt16LE(6)], [size, size, 32]);
    assert.deepEqual([entry.readUInt32LE(8), entry.readUInt16LE(12)], [data.length, i + 1]);
  });
});

interface Node {
  name: string;
  value: Buffer;
  children: Node[];
}
const aligned = (at: number) => (at + 3) & ~3;

/** Reads a version resource as Windows does: every part starts on a multiple of four bytes. */
function readNode(bytes: Buffer, at: number): Node & { end: number } {
  const end = at + bytes.readUInt16LE(at);
  const isText = bytes.readUInt16LE(at + 4) === 1;
  const length = bytes.readUInt16LE(at + 2) * (isText ? 2 : 1);
  let p = at + 6;
  let name = '';
  for (; bytes.readUInt16LE(p); p += 2) name += String.fromCharCode(bytes.readUInt16LE(p));
  p = aligned(p + 2);
  const value = bytes.subarray(p, p + length);
  const children: Node[] = [];
  for (p = aligned(p + length); p < end; ) {
    const child = readNode(bytes, p);
    children.push(child);
    p = aligned(child.end);
  }
  return { name, value, children, end };
}

test('the program’s details read back as they were written, odd lengths and other letters included', () => {
  const details = { version: '1.24.3', product: 'Tale of Feiliheim', company: 'Æva', copyright: '© 2026 Æva.', file: 'Tale of Feiliheim.exe' };
  const bytes = versionResource(details);
  const root = readNode(bytes, 0);
  assert.equal(root.name, 'VS_VERSION_INFO');
  assert.equal(root.end, bytes.length);
  assert.equal(root.value.readUInt32LE(0), 0xfeef04bd);
  for (const at of [8, 16]) assert.deepEqual([root.value.readUInt16LE(at + 2), root.value.readUInt16LE(at), root.value.readUInt16LE(at + 6)], [1, 24, 3]);
  const [strings, vars] = root.children;
  assert.deepEqual([strings.name, strings.children[0].name, vars.name], ['StringFileInfo', '040904B0', 'VarFileInfo']);
  const read = Object.fromEntries(strings.children[0].children.map((s) => [s.name, s.value.toString('utf16le').replace(/\0$/, '')]));
  assert.deepEqual(read, {
    CompanyName: 'Æva',
    FileDescription: 'Tale of Feiliheim',
    FileVersion: '1.24.3',
    InternalName: 'Tale of Feiliheim',
    LegalCopyright: '© 2026 Æva.',
    OriginalFilename: 'Tale of Feiliheim.exe',
    ProductName: 'Tale of Feiliheim',
    ProductVersion: '1.24.3',
  });
});

test('the developer switches go off in place, and nothing else in the program changes', (t) => {
  const exe = join(folder(t), 'game.exe');
  const mark = 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX';
  const program = (states: string, layout = 1) => Buffer.concat([Buffer.from(`before${mark}`), Buffer.from([layout, states.length]), Buffer.from(`${states}after`)]);
  writeFileSync(exe, program('101100011'));
  assert.equal(turnFusesOff(exe), '000000001');
  assert.deepEqual(readFileSync(exe), program('000000001'));
  // One that Electron itself took out stays out.
  writeFileSync(exe, program('r01100011'));
  assert.equal(turnFusesOff(exe), 'r00000001');
  assert.ok(FUSES_OFF.every((i) => readFuses(exe).state[i] !== '1'));
  for (const [what, bytes] of [
    ['no mark', Buffer.from('nothing here')],
    ['two marks', Buffer.concat([program('1'), program('1')])],
    ['another layout', program('101100011', 2)],
  ] as const) {
    writeFileSync(exe, bytes);
    assert.throws(() => turnFusesOff(exe), /switches/, what);
    assert.deepEqual(readFileSync(exe), bytes, `${what}: the file was left alone`);
  }
});

test('a private detail stops the package, in a text or in a picture’s tags', async (t) => {
  const dir = folder(t);
  const search = async (name: string, data: string | Buffer, user = 'Somebody') => {
    writeFileSync(join(dir, name), data);
    const wrong = await findPrivateDetails([join(dir, name)], dir, user);
    rmSync(join(dir, name));
    return wrong;
  };
  const clean = `const a="atlas",y="2026",s="a game";${SAID_ON_PURPOSE.join(';')}`;
  assert.deepEqual(await search('index.js', clean), []);
  const { texts } = await privateDetails();
  assert.ok(texts.length > 200, `only ${texts.length} texts to look for`);
  const missed = [];
  for (const text of texts) if (!(await search('index.js', `${clean}${text}`)).length) missed.push(text.slice(0, 3));
  assert.deepEqual(missed, []);
  const long = texts.find((text) => /^[\w -]{12,}$/.test(text))!;
  // In a picture's bytes, and with a dash or an æ as well.
  for (const text of [long, texts.find((t) => t.length > 12 && /[^\x00-\x7f]/.test(t) && !texts.some((other) => other !== t && t.includes(other)))!])
    assert.equal((await search('title.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 0, 255]), Buffer.from(text)]))).length, 1);
  assert.match((await search('index.js', 'mail someone@example.com'))[0], /email address/);
  assert.deepEqual(await search('licenses.txt', 'mail someone@example.com'), []);
  for (const path of ['C:\\Users\\Somebody\\x', 'C:\\\\Users\\\\Somebody\\\\x', 'file:///C:/Users/somebody/x'])
    assert.match((await search('film.webm', path))[0], /path on this computer/);
  // Said without the detail itself.
  for (const line of await search('index.js', long)) assert.ok(!line.includes(long));
});

test('a name or the phone number stops the package however it is written', async (t) => {
  const file = join(folder(t), 'index.js');
  const search = async (text: string) => {
    writeFileSync(file, text);
    return (await findPrivateDetails([file], join(file, '..'), 'Somebody')).join();
  };
  const digits = (await privateDetails()).texts.find((text) => /^\d{10,}$/.test(text))!.slice(-8);
  const pairs = digits.match(/../g)!.join(' ');
  for (const text of ['won at the university of agder', 'A student at UiA.', 'About Yones, kept by a memory.', `call ${pairs}`, `(+47)${digits}`])
    assert.match(await search(text), /a name of the portfolio/, text.replace(/\d/g, '#'));
  for (const text of ['Tale of Feiliheim', 'shell.openPath(file)', 'aspect-ratio: 16 / 9', 'sequia, uian', `0${digits}0`]) assert.equal(await search(text), '', text.replace(/\d/g, '#'));
});

test('a file of the portfolio stops the package under any name', async (t) => {
  const dir = folder(t);
  const assets = new URL('../public/assets/logos/', import.meta.url);
  const logo = readdirSync(assets)[0];
  writeFileSync(join(dir, 'shield.bin'), readFileSync(new URL(logo, assets)));
  assert.match((await findPrivateDetails([join(dir, 'shield.bin')], dir)).join(), /shield\.bin is one of the portfolio's files/);
});
