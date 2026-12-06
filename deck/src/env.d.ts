declare module "*?raw" {
  const text: string;
  export default text;
}

// Library functions typed as what they return, so no `any` enters from them: a parsed value is unknown until the
// plugin checks it, an array found by Array.isArray holds unknown items, and the entries and values of an object
// without an index signature are unknown. These declarations come before the library's own, so they win.
interface JSON {
  parse(text: string, reviver?: (this: unknown, key: string, value: unknown) => unknown): unknown;
  // parse reads its argument as a string, so a host command's null answer parses as null, as it always did.
  parse(text: string | null, reviver?: (this: unknown, key: string, value: unknown) => unknown): unknown;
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
// includes, has and get take any value and answer whether the collection holds it (SameValueZero), so a list, set or
// map keyed by strings can be asked about a value not yet known to be a string, as the plugin does throughout.
interface Array<T> {
  includes(searchElement: unknown, fromIndex?: number): boolean;
}
interface ReadonlyArray<T> {
  includes(searchElement: unknown, fromIndex?: number): boolean;
}
interface Set<T> {
  has(value: unknown): boolean;
}
interface ReadonlySet<T> {
  has(value: unknown): boolean;
}
interface Map<K, V> {
  has(key: unknown): boolean;
  get(key: unknown): V | undefined;
  delete(key: unknown): boolean;
}
interface ReadonlyMap<K, V> {
  has(key: unknown): boolean;
  get(key: unknown): V | undefined;
}
// test converts its argument to a string first, so a value not yet known to be a string can be tested as it always was.
interface RegExp {
  test(string: unknown): boolean;
}
// hasOwn converts the key to a property key first, so a key not yet known to be a string can be looked up.
interface ObjectConstructor {
  hasOwn(o: object, v: unknown): boolean;
}
// filter(Boolean) keeps the truthy items, so what it returns holds no null, undefined, false, 0 or "".
interface Array<T> {
  filter(predicate: BooleanConstructor, thisArg?: unknown): Exclude<T, null | undefined | false | 0 | "">[];
}
// parse reads its argument as a string, so a missing time (null or undefined) parses as NaN, as the plugin relies on.
interface DateConstructor {
  parse(s: string | null | undefined): number;
}
// isFinite, isInteger and isSafeInteger answer true only for numbers, so they tell TypeScript the value is a number.
interface NumberConstructor {
  isFinite(number: unknown): number is number;
  isInteger(number: unknown): number is number;
  isSafeInteger(number: unknown): number is number;
}
