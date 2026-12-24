// Copied from shared/standard/lib.d.ts by `npm run sync`: edit it there, then run `npm run sync`.
// Library typings made stricter, so no `any` enters a plugin from them: a parsed value is unknown until the plugin
// checks it, an array found by Array.isArray holds unknown items, and the entries and values of an object without an
// index signature are unknown. Declared before the library's own, so they win. Only typings that make types stricter
// belong here: a typing that lets a call accept more than the library allows (includes(unknown), Date.parse(null)) is
// a widening, and adopted plugins narrow the value in their code instead (docs/adopting-the-standard.md).
interface JSON {
  parse(text: string, reviver?: (this: unknown, key: string, value: unknown) => unknown): unknown;
}
interface ArrayConstructor {
  isArray(arg: unknown): arg is unknown[];
}
interface ObjectConstructor {
  entries<T>(o: { [s: string]: T } | ArrayLike<T>): [string, T][];
  entries(o: {}): [string, unknown][];
  values<T>(o: { [s: string]: T } | ArrayLike<T>): T[];
  values(o: {}): unknown[];
}
