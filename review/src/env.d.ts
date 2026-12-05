declare module "*?raw" {
  const text: string;
  export default text;
}

// Library functions typed as what they do, so no `any` enters from them (as in hub/src/env.d.ts) and the code reads as
// written: a parsed value is unknown until the code checks it, an array found by Array.isArray holds unknown items,
// filter(Boolean) keeps only truthy items (never null or undefined), and has/includes answer false for null or
// undefined, which they accept at run time. These declarations come before the library's own, so they win.
interface JSON {
  parse(text: string, reviver?: (this: unknown, key: string, value: unknown) => unknown): unknown;
}
interface ArrayConstructor {
  isArray(arg: unknown): arg is unknown[];
}
interface Array<T> {
  filter(predicate: BooleanConstructor): NonNullable<T>[];
  includes(searchElement: T | null | undefined, fromIndex?: number): boolean;
}
interface ReadonlyArray<T> {
  filter(predicate: BooleanConstructor): NonNullable<T>[];
  includes(searchElement: T | null | undefined, fromIndex?: number): boolean;
}
interface Map<K, V> {
  get(key: K | null | undefined): V | undefined;
}
interface ReadonlyMap<K, V> {
  get(key: K | null | undefined): V | undefined;
}
interface Set<T> {
  has(value: T | null | undefined): boolean;
}
interface ReadonlySet<T> {
  has(value: T | null | undefined): boolean;
}
