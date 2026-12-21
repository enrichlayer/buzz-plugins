// Image bytes: decoded size from the header alone, animation, and the smaller copy that is kept and shown.
import { ANIMATED_KEEP_BYTES, ENCODE_QUALITY } from "./constants";
import { isInteger } from "./standard/json";

/** An image's decoded size. */
export type ImageDimensions = { width: number; height: number };

/** A side length in pixels: a positive integer up to 20,000, or null. */
export function dimension(value: unknown): number | null {
  return isInteger(value) && value > 0 && value <= 20_000 ? value : null;
}

/** A size whose two sides are each a dimension, or null. */
export function knownSize(width: unknown, height: unknown): ImageDimensions | null {
  const side = dimension(width);
  const otherSide = dimension(height);
  return side && otherSide ? { width: side, height: otherSide } : null;
}

/** Whether image bytes name a size within `maxPixels`: an unknown size never passes. */
export function imageFits(bytes: Uint8Array, maxPixels: number): boolean {
  const size = imageSize(bytes);
  return !!size && size.width * size.height <= maxPixels;
}

/** Width and height from a PNG, GIF, JPEG, AVIF or WebP header, or null. Reads only the image's own binary header. */
export function imageSize(bytes: Uint8Array): ImageDimensions | null {
  const at = (i: number, n: number) => bytes.length >= i + n;
  const be16 = (i: number) => bytes[i] << 8 | bytes[i + 1];
  const le16 = (i: number) => bytes[i] | bytes[i + 1] << 8;
  const le24 = (i: number) => bytes[i] | bytes[i + 1] << 8 | bytes[i + 2] << 16;
  const be32 = (i: number) => (bytes[i] << 24 >>> 0) + (bytes[i + 1] << 16) + (bytes[i + 2] << 8) + bytes[i + 3];
  if (at(0, 16) && String.fromCharCode(...bytes.subarray(4, 12)) === "ftypavif") return avifSize(bytes);
  if (at(0, 24) && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return knownSize(be32(16), be32(20));
  if (at(0, 10) && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return gifSize(bytes, le16);
  if (at(0, 30) && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP") {
    const chunk = String.fromCharCode(...bytes.subarray(12, 16));
    if (chunk === "VP8X") return knownSize(le24(24) + 1, le24(27) + 1);
    if (chunk === "VP8L") {
      const bits = bytes[21] | bytes[22] << 8 | bytes[23] << 16 | bytes[24] << 24;
      return knownSize((bits & 0x3fff) + 1, (bits >> 14 & 0x3fff) + 1);
    }
    if (chunk === "VP8 ") return knownSize(le16(26) & 0x3fff, le16(28) & 0x3fff);
    return null;
  }
  if (at(0, 4) && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (at(i, 9)) {
      if (bytes[i] !== 0xff) return null;
      const marker = bytes[i + 1];
      if (marker === 0xff) { i++; continue; }
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return knownSize(be16(i + 7), be16(i + 5));
      if (marker === 0xd8 || marker >= 0xd0 && marker <= 0xd7 || marker === 0x01) { i += 2; continue; }
      i += 2 + be16(i + 2);
    }
  }
  return null;
}

/** Read the spatial extents only inside AVIF's meta/iprp/ipco property boxes.
 * Bound every box by its parent and use the largest dimensions across items. */
function avifSize(bytes: Uint8Array): ImageDimensions | null {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const word = (offset: number) => data.getUint32(offset);
  const path = ["meta", "iprp", "ipco", "ispe"];
  let width = 0;
  let height = 0;
  function walk(start: number, end: number, depth: number): boolean {
    let i = start;
    while (i + 8 <= end) {
      const size = word(i);
      if (size < 8 || size > end - i) return false;
      const name = String.fromCharCode(...bytes.subarray(i + 4, i + 8));
      if (name === path[depth]) {
        if (name === "ispe") {
          if (size !== 20 || word(i + 8) !== 0) return false;
          const item = knownSize(word(i + 12), word(i + 16));
          if (!item) return false;
          width = Math.max(width, item.width);
          height = Math.max(height, item.height);
        } else if (!walk(i + (name === "meta" ? 12 : 8), i + size, depth + 1)) return false;
      }
      i += size;
    }
    return i === end;
  }
  return walk(0, bytes.length, 0) ? knownSize(width, height) : null;
}

/**
 * A GIF's decoded size: its screen, grown to hold the largest frame named by an image descriptor in the first
 * 64 KB, since a frame may be larger than the screen it claims.
 */
function gifSize(bytes: Uint8Array, le16: (i: number) => number): ImageDimensions | null {
  let width = le16(6);
  let height = le16(8);
  const end = Math.min(bytes.length, 64 * 1024);
  const colourTable = (packed: number) => packed & 0x80 ? 3 * 2 ** ((packed & 7) + 1) : 0;
  const skipBlocks = (i: number) => {
    while (i < end && bytes[i] !== 0) i += bytes[i] + 1;
    return i + 1;
  };
  let i = 13 + colourTable(bytes[10]);
  while (i < end) {
    if (bytes[i] === 0x21) {
      i = skipBlocks(i + 2);
    } else if (bytes[i] === 0x2c && i + 10 <= end) {
      width = Math.max(width, le16(i + 1) + le16(i + 5));
      height = Math.max(height, le16(i + 3) + le16(i + 7));
      i = skipBlocks(i + 11 + colourTable(bytes[i + 9]));
    } else {
      break;
    }
  }
  return knownSize(width, height);
}

/** Whether image bytes are an animated GIF (a looping-extension block) or an animated WebP (VP8X animation flag). */
export function animatedImage(bytes: Uint8Array): boolean {
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    const text = new TextDecoder("latin1").decode(bytes.subarray(0, Math.min(bytes.length, 64 * 1024)));
    return text.includes("NETSCAPE2.0") || text.includes("ANIMEXTS1.0");
  }
  return bytes.length >= 21 && String.fromCharCode(...bytes.subarray(8, 16)) === "WEBPVP8X" && (bytes[20] & 0x02) !== 0;
}

/** The 2D context calls a downscale makes, on a canvas or an OffscreenCanvas. */
interface DrawingContext {
  drawImage(image: ImageBitmap, dx: number, dy: number, dw: number, dh: number): void;
}

/** What a downscale draws on: an OffscreenCanvas or a canvas element. */
interface DrawingSurface {
  width: number;
  height: number;
  getContext(contextId: "2d"): DrawingContext | null;
}

/** An OffscreenCanvas, which encodes with convertToBlob. */
interface OffscreenSurface extends DrawingSurface {
  convertToBlob(options?: ImageEncodeOptions): Promise<Blob>;
  toBlob?: undefined;
}

/** A canvas element, which encodes with toBlob. */
interface CanvasSurface extends DrawingSurface {
  convertToBlob?: undefined;
  toBlob(callback: BlobCallback, type?: string, quality?: number): void;
}

type Surface = OffscreenSurface | CanvasSurface;

/** Where downscaleImage decodes and encodes: the page by default, any of it possibly missing. */
export interface DownscaleEnv {
  createImageBitmap?: (image: Blob, options?: ImageBitmapOptions) => Promise<ImageBitmap>;
  OffscreenCanvas?: new (width: number, height: number) => OffscreenSurface;
  document?: { createElement(tagName: "canvas"): CanvasSurface };
}

/**
 * A copy of `blob` whose longest side is at most `maxSide`, re-encoded as WebP (else JPEG), decoded once with createImageBitmap's resize options when the platform takes them. The
 * original comes back when it is already small enough, when it is a small animation (an animation that is not
 * small keeps its first frame), or when the platform cannot decode or encode here (`env` defaults to the page).
 * At most DOWNSCALES_AT_ONCE images are decoded at a time; the rest wait their turn.
 */
export async function downscaleImage(blob: Blob, bytes: Uint8Array, maxSide: number, env: DownscaleEnv = globalThis): Promise<Blob> {
  const size = imageSize(bytes);
  if (!size || typeof env.createImageBitmap !== "function") return blob;
  const animated = animatedImage(bytes);
  if (animated && blob.size < ANIMATED_KEEP_BYTES) return blob;
  const longest = Math.max(size.width, size.height);
  if (longest <= maxSide && !animated) return blob;
  const scale = Math.min(1, maxSide / longest);
  const width = Math.max(1, Math.round(size.width * scale));
  const height = Math.max(1, Math.round(size.height * scale));
  await downscaleTurn();
  let bitmap: ImageBitmap | null = null;
  let canvas: Surface | null | undefined = null;
  try {
    try {
      bitmap = await env.createImageBitmap(blob, { resizeWidth: width, resizeHeight: height, resizeQuality: "high" });
    } catch {
      bitmap = await env.createImageBitmap(blob);
    }
    if (typeof env.OffscreenCanvas === "function") {
      canvas = new env.OffscreenCanvas(width, height);
    } else {
      canvas = env.document?.createElement("canvas");
      if (!canvas) return blob;
      Object.assign(canvas, { width, height });
    }
    const surface = canvas;
    const context = surface.getContext("2d");
    if (!context) return blob;
    context.drawImage(bitmap, 0, 0, width, height);
    const encode = (type: string): Promise<Blob | null> => typeof surface.convertToBlob === "function"
      ? surface.convertToBlob({ type, quality: ENCODE_QUALITY })
      : new Promise(resolve => surface.toBlob(resolve, type, ENCODE_QUALITY));
    for (const type of ["image/webp", "image/jpeg"]) {
      const out = await encode(type);
      // A platform that cannot write `type` hands back PNG instead: try the next one.
      if (out?.type === type && out.size > 0) return out;
    }
  } catch {
    // Not decodable here: keep today's behaviour and show the checked original.
  } finally {
    bitmap?.close?.();
    // Frees the canvas's pixels now rather than whenever it is collected.
    if (canvas) canvas.width = canvas.height = 0;
    downscaleDone();
  }
  return blob;
}

const DOWNSCALES_AT_ONCE = 2;
let downscaling = 0;
const downscaleWaiting: (() => void)[] = [];

/** Resolves once fewer than DOWNSCALES_AT_ONCE downscales are running; each turn ends with downscaleDone(). */
function downscaleTurn(): Promise<void> {
  if (downscaling < DOWNSCALES_AT_ONCE) {
    downscaling++;
    return Promise.resolve();
  }
  return new Promise(resolve => downscaleWaiting.push(resolve));
}

/** Hands a finished turn to the next waiting downscale, or frees it. */
function downscaleDone(): void {
  const next = downscaleWaiting.shift();
  if (next) next();
  else downscaling--;
}
