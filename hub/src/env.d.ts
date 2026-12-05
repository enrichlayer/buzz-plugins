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

// Tauri's globals in Buzz's window, as runningBuzzVersion reads them (Buzz itself uses @tauri-apps/api's getVersion,
// which a single-file plugin cannot import): the app API when the window has it, else the internal IPC call.
interface Window {
  __TAURI__?: { app?: { getVersion?: () => Promise<unknown> } };
  __TAURI_INTERNALS__?: { invoke?: (command: string) => Promise<unknown> };
}
