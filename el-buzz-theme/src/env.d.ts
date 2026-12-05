// The build (Vite) imports a file's text with `?raw`: the shared component styles (docs/converting-a-plugin.md).
declare module "*?raw" {
  const text: string;
  export default text;
}
