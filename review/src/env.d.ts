declare module "*?raw" {
  const text: string;
  export default text;
}

// Library functions typed stricter than the library, so no `any` enters from them (as in hub/src/env.d.ts): a parsed
// value is unknown until the code checks it, and an array found by Array.isArray holds unknown items. These
// declarations come before the library's own, so they win.
interface JSON {
  parse(text: string, reviver?: (this: unknown, key: string, value: unknown) => unknown): unknown;
}
interface ArrayConstructor {
  isArray(arg: unknown): arg is unknown[];
}
