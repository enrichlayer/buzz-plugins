// The team plugin owns the GitHub repository panel. Buzz selects it through the public panels API.
import type { PanelProps } from "./host";
import { panels, spawns, type ReviewHost } from "./host";
import type { ReviewRuntime } from "./runtime";
import { isPlainObject } from "./standard/json";

const reserved = new Set(["apps","collections","customer-stories","enterprise","events","explore","features","issues","marketplace","new","notifications","orgs","organizations","pulls","search","settings","sponsors","topics","users"]);

function repositorySlug(target: string) {
  if (typeof target !== "string") return null;
  const match = /^https:\/\/github\.com\/([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)\/([\w.-]{1,100})\/?$/i.exec(target);
  if (!match || reserved.has(match[1].toLowerCase()) || match[2] === "." || match[2] === "..") return null;
  return match[1] + "/" + match[2];
}

type Details = { description: string; stars: number; language?: string; branch?: string; signedIn: boolean };
const optionalString = (value: unknown) => typeof value === "string" && value.length ? value : undefined;

function details(json: string, signedIn: boolean): Details {
  const data: unknown = JSON.parse(json);
  if (!isPlainObject(data)) throw new Error("Invalid repository response");
  const stars = signedIn ? data.stargazerCount : data.stargazers_count;
  if (typeof stars !== "number" || !Number.isSafeInteger(stars) || stars < 0) throw new Error("Missing star count");
  return {
    description: optionalString(data.description) ?? "", stars, signedIn,
    language: optionalString(signedIn && isPlainObject(data.primaryLanguage) ? data.primaryLanguage.name : data.language),
    branch: optionalString(signedIn && isPlainObject(data.defaultBranchRef) ? data.defaultBranchRef.name : data.default_branch),
  };
}

async function readRepository(host: ReviewHost | undefined, slug: string, signal: AbortSignal): Promise<Details> {
  if (spawns(host)) {
    try {
      let output = "";
      const child = await host.spawn("github-repository", {
        args: ["https://github.com/" + slug],
        onStdout(chunk) { if (output.length < 32_768) output += chunk; },
      });
      const stop = () => { void child.kill().catch(() => {}); };
      if (signal.aborted) stop();
      signal.addEventListener("abort", stop);
      const timeout = setTimeout(stop, 8000);
      try {
        await child.end();
        if (await child.exited === 0 && output.length < 32_768) return details(output, true);
      } finally {
        clearTimeout(timeout);
        signal.removeEventListener("abort", stop);
      }
    } catch { /* Public repositories are also available without a CLI sign-in. */ }
  }
  signal.throwIfAborted();
  if (!host?.request) throw new Error("Repository details are unavailable on this device.");
  const response = await host.request({ url: "https://api.github.com/repos/" + slug, method: "GET", timeoutMs: 10000 });
  if (response.status === 404) throw new Error("Repository unavailable. For a private repository, sign in to the GitHub CLI with an account that can read it.");
  if (response.status !== 200) throw new Error("GitHub could not load the repository details.");
  return details(response.body, false);
}

export function registerRepositoryPanel(rt: ReviewRuntime) {
  const {ctx, React, h, ReviewButton, decisionIcon} = rt;
  const registry = panels(ctx);
  if (!registry) return;
  function Repository({ slug }: { slug: string }) {
    rt.useReviewStyles();
    const [attempt, retry] = React.useState(0);
    const [result, setResult] = React.useState<Details | string | null>(null);
    React.useEffect(() => {
      const controller = new AbortController();
      setResult(null);
      readRepository(ctx.host, slug, controller.signal).then(
        value => { if (!controller.signal.aborted) setResult(value); },
        error => { if (!controller.signal.aborted) setResult(error instanceof Error && error.message.startsWith("Repository unavailable.") ? error.message : "GitHub could not load the repository details."); },
      );
      return () => controller.abort();
    }, [slug, attempt]);
    const [owner, name] = slug.split("/");
    const external = { target: "_blank", rel: "noopener noreferrer" };
    const fact = (label: string, value: string | number, icon?: string) => h("div", null,
      h("dt", null, icon && decisionIcon(icon), label), h("dd", null, value));
    return h("section", { className: "el-repository-panel", "aria-label": "GitHub repository" },
      h("header", null, h("h2", null, h("a", { href: "https://github.com/" + owner, ...external }, owner),
        h("span", null, " / "), name),
        h("a", { className: "el-repository-open", href: "https://github.com/" + slug, ...external },
          "Open on GitHub", decisionIcon("M9 2h5v5M14 2L7 9M6 4H2v10h10v-4"))),
      result === null ? h("p", {role:"status"}, "Loading repository…")
        : typeof result === "string" ? h("div", null, h("p", {role:"alert"}, result),
          h(ReviewButton, {size:"sm", variant:"subtle", onClick: () => retry(n => n + 1)}, decisionIcon("M13 6a5 5 0 1 0 0 5M13 2v4H9"), "Try again"))
        : h(React.Fragment, null, result.description && h("p", null, result.description),
          h("dl", null, fact("Stars", result.stars.toLocaleString(), "m8 1 2.1 4.3 4.7.7-3.4 3.3.8 4.7L8 11.8 3.8 14l.8-4.7L1.2 6l4.7-.7z"),
            result.language && fact("Language", result.language, "M5 4L1 8l4 4M11 4l4 4-4 4M9 3l-2 10"),
            result.branch && fact("Default branch", result.branch)),
          h("footer", null, result.signedIn ? "Read with your GitHub CLI sign-in." : "Public GitHub data")));
  }
  registry.register({ id:"github-repository", title:"GitHub repository", order:-10,
    matches(target) {
      if (!repositorySlug(target)) return false;
      // The bundled panel's matcher reflects the user's “Open GitHub links in Buzz” preference.
      const github = registry.snapshot?.().find(entry => entry.pluginId === "buzz.github" && entry.id === "object");
      return github ? github.matches(target) : true;
    },
    component({target}: PanelProps) {
      const slug = repositorySlug(target);
      return slug ? h(Repository, {key:slug, slug}) : null;
    },
  });
}
