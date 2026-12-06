import { SIGNATURE_KIND, SILENT_SIGNER } from "./silent-constants";
import { isObject } from "./standard/json";

/** A detached signature's check (verifyDetached): the signed file's SHA-256, or why it failed. */
export type SignatureCheck = { ok: true; sha256: string } | { ok: false; reason: string };

const hexBytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (b) => parseInt(b, 16));
export const bytesHex = (bytes: ArrayLike<number>) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const utf8 = (text: string) => new TextEncoder().encode(text);
export async function sha256(bytes: string | Uint8Array<ArrayBuffer>) {
  return new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", typeof bytes === "string" ? utf8(bytes) : bytes));
}

// BIP-340 Schnorr verification over secp256k1 (Nostr signatures), BigInt and Jacobian points.
/** A point in Jacobian coordinates [X, Y, Z]; Z = 0 is the point at infinity. */
type Point = [bigint, bigint, bigint];
const FP = 2n ** 256n - 0x1000003d1n;
const FN = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const G: Point = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n, 1n];
const md = (a: bigint, m = FP) => ((a % m) + m) % m;
function mpow(b: bigint, e: bigint) { let r = 1n; b = md(b); while (e > 0n) { if (e & 1n) r = (r * b) % FP; b = (b * b) % FP; e >>= 1n; } return r; }
const ZERO: Point = [0n, 1n, 0n];
function pdbl([X, Y, Z]: Point): Point {
  if (Z === 0n || Y === 0n) return ZERO;
  const YY = (Y * Y) % FP, S = (4n * X * YY) % FP, M = (3n * X * X) % FP;
  const X3 = md(M * M - 2n * S);
  return [X3, md(M * (S - X3) - 8n * YY * YY), (2n * Y * Z) % FP];
}
function padd(a: Point, b: Point): Point {
  const [X1, Y1, Z1] = a, [X2, Y2, Z2] = b;
  if (Z1 === 0n) return b;
  if (Z2 === 0n) return a;
  const Z1Z1 = (Z1 * Z1) % FP, Z2Z2 = (Z2 * Z2) % FP;
  const U1 = (X1 * Z2Z2) % FP, U2 = (X2 * Z1Z1) % FP, S1 = (Y1 * Z2 * Z2Z2) % FP, S2 = (Y2 * Z1 * Z1Z1) % FP;
  if (U1 === U2) return S1 === S2 ? pdbl(a) : ZERO;
  const H = md(U2 - U1), R = md(S2 - S1), HH = (H * H) % FP, HHH = (H * HH) % FP, V = (U1 * HH) % FP;
  const X3 = md(R * R - HHH - 2n * V);
  return [X3, md(R * (V - X3) - S1 * HHH), (H * Z1 * Z2) % FP];
}
function pmul(k: bigint, p: Point) { let r = ZERO; while (k > 0n) { if (k & 1n) r = padd(r, p); p = pdbl(p); k >>= 1n; } return r; }
const big = (bytes: Uint8Array) => BigInt("0x" + (bytesHex(bytes) || "0"));
async function taggedHash(tag: string, ...parts: Uint8Array[]) {
  const t = await sha256(tag);
  const all = new Uint8Array(64 + parts.reduce((n, p) => n + p.length, 0));
  all.set(t, 0); all.set(t, 32);
  let at = 64;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return sha256(all);
}
/** True when sig (128 hex) is pubkey's (64 hex, x-only) BIP-340 signature of msg (64 hex). */
export async function schnorrVerify(sigHex: unknown, msgHex: unknown, pubHex: unknown) {
  if (typeof sigHex !== "string" || typeof msgHex !== "string" || typeof pubHex !== "string" || ![sigHex, msgHex, pubHex].every((v, i) => typeof v === "string" && /^[0-9a-f]+$/.test(v) && v.length === [128, 64, 64][i])) return false;
  const x = BigInt("0x" + pubHex);
  if (x >= FP) return false;
  const c = md(x ** 3n + 7n);
  let y = mpow(c, (FP + 1n) / 4n);
  if ((y * y) % FP !== c) return false;
  if (y & 1n) y = FP - y;
  const r = BigInt("0x" + sigHex.slice(0, 64)), s = BigInt("0x" + sigHex.slice(64));
  if (r >= FP || s >= FN) return false;
  const e = big(await taggedHash("BIP0340/challenge", hexBytes(sigHex.slice(0, 64)), hexBytes(pubHex), hexBytes(msgHex))) % FN;
  const [X, Y, Z] = padd(pmul(s, G), pmul(md(FN - e, FN), [x, y, 1n]));
  if (Z === 0n) return false;
  const zi = mpow(Z, FP - 2n), z2 = (zi * zi) % FP;
  return ((Y * z2 * zi) % FP) % 2n === 0n && (X * z2) % FP === r;
}

/**
 * Checks a detached signature the way Buzz checks a policy's (crates/plugin-manager/src/lib.rs
 * policy_signer): a kind 1064 event with empty content, exactly one x tag (the file's SHA-256) and one t tag
 * (marker), signed by signer. Resolves { ok: true, sha256 } or { ok: false, reason }.
 */
export async function verifyDetached(text: string, sigText: string, marker: string, signer = SILENT_SIGNER): Promise<SignatureCheck> {
  const fail = (reason: string): SignatureCheck => ({ ok: false, reason });
  let event: unknown;
  try { event = JSON.parse(sigText); } catch { return fail("signature is not JSON"); }
  if (!isObject(event)) return fail("signature is not an event");
  if (event.pubkey !== signer) return fail("signed by another key");
  if (event.kind !== SIGNATURE_KIND || event.content !== "" || !Array.isArray(event.tags) || !Number.isInteger(event.created_at)) return fail("not a signature event");
  const digest = bytesHex(await sha256(text));
  for (const [key, want] of [["x", digest], ["t", marker]]) {
    const values = event.tags.filter((t): t is unknown[] => Array.isArray(t) && t[0] === key);
    if (values.length !== 1 || values[0].length !== 2 || values[0][1] !== want) return fail(key === "x" ? "signature is for other bytes" : "signature is for another purpose");
  }
  const id = bytesHex(await sha256(JSON.stringify([0, event.pubkey, event.created_at, event.kind, event.tags, event.content])));
  if (event.id !== id) return fail("signature event id mismatch");
  if (!(await schnorrVerify(event.sig, id, signer))) return fail("bad signature");
  return { ok: true, sha256: digest };
}
