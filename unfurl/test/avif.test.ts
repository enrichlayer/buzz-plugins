import test from "node:test";
import assert from "node:assert/strict";
import { imageFits, imageSize, MAX_IMAGE_PIXELS } from "./plugin.ts";

function number(value: number) {
  const data = Buffer.alloc(4);
  data.writeUInt32BE(value);
  return data;
}

function box(name: string, ...parts: Buffer[]) {
  const body = Buffer.concat(parts);
  return Buffer.concat([number(body.length + 8), Buffer.from(name), body]);
}

const type = box("ftyp", Buffer.from("avif"), number(0));
const size = (side: number) => box("ispe", number(0), number(side), number(side));
const avif = (...props: Buffer[]) => Buffer.concat([type, box("meta", number(0), box("iprp", box("ipco", ...props)))]);

test("AVIF checks every spatial extent before decoding a storefront thumbnail", () => {
  assert.deepEqual(imageSize(avif(size(2048))), { width: 2048, height: 2048 });
  assert.equal(imageFits(avif(size(128), size(5000)), MAX_IMAGE_PIXELS), false);
  assert.equal(imageSize(avif(size(100)).subarray(0, -1)), null);
  assert.equal(imageSize(Buffer.concat([type, box("mdat", size(32))])), null);
  assert.equal(imageSize(avif(number(0), Buffer.from("ispe"))), null);
});
