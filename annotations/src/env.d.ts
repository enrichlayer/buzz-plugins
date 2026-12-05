declare module "*?raw" {
  const text: string;
  export default text;
}

// JSON.parse typed as what it returns, so no `any` enters from it: a parsed annotation marker is unknown until
// parseAnnotation checks it. This declaration comes before the library's own, so it wins.
interface JSON {
  parse(text: string, reviver?: (this: unknown, key: string, value: unknown) => unknown): unknown;
}
