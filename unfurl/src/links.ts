import { MAX_URL } from "./constants";

/** Names that resolve only inside a network: the host refuses private addresses, but a name on a VPN can resolve publicly. */
const LOCAL_NAME = /(?:^|\.)(?:localhost|local|internal|intranet|lan|home|corp|arpa|localdomain|svc|consul|ts\.net|test|example|invalid|onion)$/i;

/** `value` (resolved against `base`) as an https URL on a public name, or null. Every hop is checked here. */
export function publicUrl(value: unknown, base?: string): URL | null {
  if (typeof value !== "string" || !value || value.length > MAX_URL) return null;
  let url;
  try {
    url = new URL(value, base);
  } catch {
    return null;
  }
  const name = url.hostname.replace(/\.+$/, "");
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443") ||
      !name.includes(".") || LOCAL_NAME.test(name) || /^[\d.]+$/.test(name) || name.startsWith("[") ||
      url.href.length > MAX_URL) return null;
  return url;
}
