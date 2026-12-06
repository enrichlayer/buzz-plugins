declare module "*?raw" {
  const text: string;
  export default text;
}

// Library functions typed as what they return, so no `any` enters from them: a parsed value is unknown until the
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
// RegExp.prototype.test reads its argument as a string (ToString), whatever its type. The plugin tests fields of
// parsed JSON and relay events that way before it knows they are strings (an absent id tests as "undefined").
interface RegExp {
  test(value: unknown): boolean;
}
