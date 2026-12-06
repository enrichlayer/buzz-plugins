declare module "*?raw" {
  const text: string;
  export default text;
}

// Library functions typed stricter than the library, so no `any` enters from them: a parsed value is unknown until the
// plugin checks it, an array found by Array.isArray holds unknown items, and the entries and values of an object
// without an index signature are unknown. These declarations come before the library's own, so they win.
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
