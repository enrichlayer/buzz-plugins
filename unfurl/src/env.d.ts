// Two library functions typed as what they return, so no `any` enters from them: a parsed value (X's answers, local
// storage) is unknown until unfurl checks it, and an array found by Array.isArray holds unknown items (the library
// says any). Both declarations come before the library's own, so they win.
interface JSON {
  parse(text: string, reviver?: (this: unknown, key: string, value: unknown) => unknown): unknown;
}
interface ArrayConstructor {
  isArray(arg: unknown): arg is unknown[];
}
