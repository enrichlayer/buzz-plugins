declare module "*?raw" {
  const text: string;
  export default text;
}

// Two library functions typed as what they return, so no `any` enters from them: a parsed value is unknown until
// EL Hub checks it, and an array found by Array.isArray holds unknown items (the library says any; for a readonly
// array it would even turn the items into any). Both declarations come before the library's own, so they win.
interface JSON {
  parse(text: string, reviver?: (this: unknown, key: string, value: unknown) => unknown): unknown;
}
interface ArrayConstructor {
  isArray(arg: unknown): arg is unknown[];
}
