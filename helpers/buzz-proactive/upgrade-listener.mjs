// The old adapter contains a machine-specific public key. Never commit that file.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function upgrade(source) {
  function replace(pattern, value) {
    if (source.match(pattern)?.length !== 1) throw Error("Unexpected listener version");
    source = source.replace(pattern, value);
  }
  replace(/me\?\.pubkey !== "[a-f0-9]{64}" \|\|/g,
    '!/^[a-f0-9]{64}$/.test(process.env.BUZZ_LAPTOP_PUBKEY ?? "") ||\n\tme?.pubkey !== process.env.BUZZ_LAPTOP_PUBKEY ||');
  replace(/await buzz\("channels", "list"\)/g, 'await buzz("channels", "list", "--member")');
  replace(/let list = await buzz\("channels", "members", "--channel", channel\);\s+if \(c\.visibility === "open" && !list\.some\(\(m\) => m\.pubkey === me\.pubkey\)\) \{\s+await buzz\("channels", "join", "--channel", channel\);\s+list = await buzz\("channels", "members", "--channel", channel\);\s+\}/g,
    'const list = await buzz("channels", "members", "--channel", channel);');
  if (!source.includes("await listenerPass(") || source.includes('"join"')) throw Error("Unexpected listener version");
  return source;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(upgrade(readFileSync(process.argv[2], "utf8")));
}
