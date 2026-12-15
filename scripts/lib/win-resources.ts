/**
 * What Windows shows for the game's program file (T-130, D-110): its icon, and the details in Properties. These builders
 * make the bytes; exe-resources.ps1 puts them into the file through Windows' own UpdateResource.
 */
import { Pixmap } from './pixmap.ts';
import { encodePNG } from './png.ts';

/** The icon's sizes in pixels, all whole multiples of the 16 px favicon so every pixel stays square. */
export const ICON_SIZES = [16, 32, 48, 64, 128, 256] as const;

/** An image drawn larger with square pixels. */
export function enlarge(img: Pixmap, times: number): Pixmap {
  const out = new Pixmap(img.w * times, img.h * times);
  for (let y = 0; y < out.h; y++) {
    for (let x = 0; x < out.w; x++) out.set(x, y, img.get(Math.floor(x / times), Math.floor(y / times)));
  }
  return out;
}

/** One size of an icon. Windows reads PNG for the 256 px size; the smaller ones are bitmaps, which every program can read. */
export function iconImage(img: Pixmap): Buffer {
  if (img.w >= 256) return encodePNG(img);
  const maskRow = Math.ceil(img.w / 32) * 4;
  const out = Buffer.alloc(40 + img.w * img.h * 4 + maskRow * img.h);
  out.writeUInt32LE(40, 0);
  out.writeInt32LE(img.w, 4);
  // An icon's bitmap counts its transparency mask as a second half of the height.
  out.writeInt32LE(img.h * 2, 8);
  out.writeUInt16LE(1, 12);
  out.writeUInt16LE(32, 14);
  out.writeUInt32LE(img.w * img.h * 4 + maskRow * img.h, 20);
  for (let y = 0; y < img.h; y++) {
    // Bitmaps run from the bottom row up, as blue, green, red, alpha.
    const row = img.h - 1 - y;
    for (let x = 0; x < img.w; x++) {
      const c = img.get(x, y);
      const at = 40 + (row * img.w + x) * 4;
      out[at] = (c >>> 8) & 255;
      out[at + 1] = (c >>> 16) & 255;
      out[at + 2] = c >>> 24;
      out[at + 3] = c & 255;
      if ((c & 255) === 0) out[40 + img.w * img.h * 4 + row * maskRow + (x >> 3)] |= 128 >> (x & 7);
    }
  }
  return out;
}

/** The directory that binds the images, stored under the ids 1, 2, 3…, into one icon. */
export function iconGroup(images: ReadonlyArray<{ size: number; data: Buffer }>): Buffer {
  const out = Buffer.alloc(6 + images.length * 14);
  out.writeUInt16LE(1, 2);
  out.writeUInt16LE(images.length, 4);
  images.forEach(({ size, data }, i) => {
    const at = 6 + i * 14;
    // One byte each, so 256 is written as 0.
    out[at] = size & 255;
    out[at + 1] = size & 255;
    out.writeUInt16LE(1, at + 4);
    out.writeUInt16LE(32, at + 6);
    out.writeUInt32LE(data.length, at + 8);
    out.writeUInt16LE(i + 1, at + 12);
  });
  return out;
}

const padded = (b: Buffer): Buffer => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b);
const wide = (text: string): Buffer => Buffer.from(`${text}\0`, 'utf16le');

/** One node of a version resource: its length, its value's length and kind, its name, its value and its children. */
function node(name: string, value: string | Buffer, children: Buffer[] = []): Buffer {
  const head = Buffer.alloc(6);
  const body = [padded(Buffer.concat([head, wide(name)])), typeof value === 'string' ? (value ? wide(value) : Buffer.alloc(0)) : value];
  const out = children.reduce((all, child) => Buffer.concat([padded(all), child]), Buffer.concat(body));
  out.writeUInt16LE(out.length, 0);
  // Counted in characters for text and in bytes for anything else.
  out.writeUInt16LE(typeof value === 'string' ? (value ? value.length + 1 : 0) : value.length, 2);
  out.writeUInt16LE(typeof value === 'string' ? 1 : 0, 4);
  return out;
}

export interface VersionDetails {
  /** `major.minor.patch`. */
  version: string;
  product: string;
  company: string;
  copyright: string;
  file: string;
}

/** The details under Properties → Details, in English. */
export function versionResource(d: VersionDetails): Buffer {
  const [major = 0, minor = 0, patch = 0] = d.version.split('.').map(Number);
  const fixed = Buffer.alloc(52);
  fixed.writeUInt32LE(0xfeef04bd, 0);
  fixed.writeUInt32LE(0x00010000, 4);
  // The file's version, then the product's.
  for (const at of [8, 16]) {
    fixed.writeUInt32LE(((major << 16) | minor) >>> 0, at);
    fixed.writeUInt32LE((patch << 16) >>> 0, at + 4);
  }
  fixed.writeUInt32LE(0x3f, 24);
  fixed.writeUInt32LE(0x00040004, 32);
  fixed.writeUInt32LE(1, 36);
  const strings = {
    CompanyName: d.company,
    FileDescription: d.product,
    FileVersion: d.version,
    InternalName: d.product,
    LegalCopyright: d.copyright,
    OriginalFilename: d.file,
    ProductName: d.product,
    ProductVersion: d.version,
  };
  return node('VS_VERSION_INFO', fixed, [
    node('StringFileInfo', '', [node('040904B0', '', Object.entries(strings).map(([k, v]) => node(k, v)))]),
    node('VarFileInfo', '', [node('Translation', Buffer.from([0x09, 0x04, 0xb0, 0x04]))]),
  ]);
}
