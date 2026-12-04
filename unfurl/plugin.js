// BEGIN shared/buzz-components.css: generated, edit the source and run `npm run sync`
const BUZZ_COMPONENT_CSS = "/* Shared component styles for every plugin: a Buzz adapter for the el-lander packages/ui\n * {Buttons,Inputs,Cards,Sidebar} conventions. Buttons, fields and cards are square;\n * SegmentedControl uses 8px/4px. Edit this file, then run `npm run sync` to embed it in\n * each plugin.js (scripts/sync-buzz-components.mjs; `npm run sync:check` verifies).\n */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) {\n  --el-control-min-height: 36px;\n  --el-font-ui: var(--font-inter, \"EL Buzz Inter\", Inter, system-ui, sans-serif);\n  --el-font-label: var(--font-retron, \"EL Buzz Retron\", Retron2000, ui-monospace, monospace);\n  font-family: var(--el-font-ui);\n}\n\n/* Workspace pages follow the Control Panel's space-y-6 section layout.\n * Percentage padding follows the host pane even inside a wide window. */\n[data-el-page-stack] {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  align-content: start;\n  gap: 1.5rem;\n  box-sizing: border-box;\n  padding: clamp(1rem, 3%, 1.5rem);\n}\n:root:root:root [data-el-page-stack] > [data-el-page-header] { margin-block-end: 0; }\n\n/* Cards/PageHeader: the title and its metadata form one group, and actions\n * have their own trailing slot. Use the available pane width on desktop. */\n:root:root:root [data-el-page-header] {\n  display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between;\n  gap: .75rem 1rem; margin: 0 0 1.5rem; min-width: 0;\n}\n:root:root:root [data-el-page-header] > :first-child { min-width: 0; }\n:root:root:root [data-el-page-title] {\n  font-family: var(--el-font-ui); color: var(--neutral-12); font-size: 1.5rem;\n  line-height: 2rem; font-weight: 400; letter-spacing: normal; margin: 0; overflow-wrap: anywhere;\n}\n:root:root:root [data-el-page-description] {\n  font-family: var(--el-font-ui); color: var(--neutral-11); font-size: .875rem;\n  line-height: 1.25rem; font-weight: 400; margin: .25rem 0 0;\n}\n:root:root:root [data-el-page-actions] {\n  display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; min-width: 0;\n}\n@container (max-width:39.99rem) {\n  :root:root:root [data-el-page-actions] { flex-basis: 100%; }\n}\n/* Cards/SectionHeader: captions group records. Keep record titles and\n * decision prompts in sentence case using the surrounding content face. */\n:root:root:root [data-el-section-title] {\n  font-family: var(--el-font-label); font-size: .75rem; line-height: 1rem; font-weight: 400;\n  letter-spacing: .05em; text-transform: uppercase; color: var(--neutral-11); margin: 0 0 1rem;\n}\n[data-el-section-header] {\n  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap;\n  gap:.5rem 1rem; margin-block-end:1rem;\n}\n:root:root:root [data-el-section-header] > [data-el-section-title] { margin:0; }\n\n/* Cards/Badge, size sm. The status label provides the meaning in both palettes. */\n[data-el-badge] {\n  display:inline-flex; align-items:center; align-self:center; width:fit-content;\n  padding:.125rem .5rem; font:400 .75rem/1rem var(--el-font-ui);\n  color:var(--neutral-11); border:1px solid var(--border); white-space:nowrap;\n}\n[data-el-badge=\"success\"] { color:var(--text-success); }\n[data-el-badge=\"warning\"] { color:var(--text-warning); }\n[data-el-badge=\"info\"] { color:var(--text-categorical-blue,var(--neutral-11)); }\n:is([data-el-badge=\"success\"],[data-el-badge=\"warning\"],[data-el-badge=\"info\"]) {\n  background:color-mix(in srgb,currentColor 10%,transparent);\n  border-color:color-mix(in srgb,currentColor 20%,transparent);\n}\n:root:root:root :is([data-el-page-actions] :is(button,a),[data-el-button]):has(> svg[aria-hidden=\"true\"]) {\n  display: inline-flex; align-items: center; gap: .5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-annotation],[data-el-theme-settings]) :is(button,a) > svg[aria-hidden=\"true\"] {\n  vertical-align: middle; flex: none; align-self: center;\n}\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-theme-settings],[data-el-deck],[data-el-setup]) :is(button,input,textarea,select,article),\n:root:root:root button[data-el-annotation], :root:root:root [data-el-annotation=\"editor\"] { border-radius:0 !important; }\n:root:root:root :is([data-el-review],[data-el-linear]) :is(.el-file-picker summary,.el-file-menu,.el-review-notice,.el-notice,.el-connect,.el-credentials[open]) { border-radius:0 !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) { border-radius:8px !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) button { border-radius:4px !important; }\n\n\n/* Button sm / primary / outline / destructive / link from @el/ui/Buttons/buttonStyles.ts. */\n:root:root:root [data-el-review] [data-el-button] { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:var(--el-control-min-height,36px) !important; padding:0 12px !important; font-size:.875rem !important; font-weight:500 !important; line-height:1.4 !important; background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important; transition:background-color 200ms,border-color 200ms,color 200ms; }\n:root:root:root [data-el-review] [data-el-button]:hover:not(:disabled) { background:var(--neutral-4) !important; border-color:var(--border) !important; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary) { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; border-color:color-mix(in srgb,var(--neutral-12) 15%,transparent) !important; box-shadow:none; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary):hover:not(:disabled) { background:var(--main-hover,var(--accent-10)) !important; color:var(--accent-contrast) !important; }\n:root:root:root [data-el-review] .el-request { background:var(--destructive-soft,var(--affordance-danger)) !important; color:var(--destructive-soft-foreground,var(--text-danger)) !important; border-color:color-mix(in srgb,var(--destructive-soft-foreground,var(--text-danger)) 30%,transparent) !important; }\n:root:root:root [data-el-review] .el-request:hover:not(:disabled) { background:var(--destructive-soft-hover,var(--affordance-danger-hover)) !important; }\n:root:root:root [data-el-review] .el-review-quiet { background:transparent !important; border-color:transparent !important; }\n:root:root:root [data-el-review] .el-review-quiet:hover:not(:disabled) { text-decoration:underline; text-underline-offset:4px; }\n:root:root:root [data-el-review] [data-el-button]:disabled { pointer-events:none; opacity:.5; }\n:root:root:root [data-el-review] [data-el-button]:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }\n@media (prefers-reduced-motion:reduce) { :root:root:root [data-el-review] [data-el-button] { transition:none; } }\n\n:root:root:root [data-el-review] [data-segments] [data-el-button] { border:0 !important; background:transparent !important; }\n:root:root:root [data-el-review] [data-segments] [data-el-button][aria-pressed=true] { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; }\n\n:root:root:root [data-el-review] [data-segments] { height:auto; min-height:40px; }\n\n/* @el/ui size=sm: align single-line fields and their actions at 36px. */\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(input:not([type=checkbox]):not([type=radio]),select) { box-sizing:border-box; height:36px !important; min-height:var(--el-control-min-height,36px) !important; padding-block:0 !important; padding-inline:12px !important; font-size:.875rem !important; line-height:1.4 !important; }\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) button:not(.el-review-line-action):not(.el-drag):not(.el-issue-row):not(.el-review-list-item):not(.el-card-title) { box-sizing:border-box; min-height:var(--el-control-min-height,36px) !important; font-size:.875rem !important; }\n:root:root:root [data-el-review] .el-file-picker summary { box-sizing:border-box; min-height:36px; padding-block:0; font-size:.875rem; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options) { height:auto !important; min-height:40px; }\n/* Inputs/Select, size sm. Keep the native popup and keyboard behavior. */\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) {\n  appearance:none; -webkit-appearance:none;\n  padding-inline-end:40px !important;\n  background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' fill='none' stroke='%23888' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") !important;\n  background-repeat:no-repeat !important; background-position:right 1rem center !important;\n}\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]):dir(rtl) { background-position:left 1rem center !important; }\n@media (forced-colors:active) {\n  :root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) { appearance:auto; -webkit-appearance:auto; background-image:none !important; padding-inline-end:12px !important; }\n}\n@media (pointer:coarse) {\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) {\n    --el-control-min-height:44px;\n  }\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(a[data-el-button],button:not(.el-review-line-action):not(.el-drag)) {\n    min-height:var(--el-control-min-height) !important;\n  }\n}\n\n/* @el/ui Cards/DataTable and Inputs/SegmentedControl. The container retains\n * overflow and narrow row layouts set by each view. */\n:root:root:root [data-el-data-table] { width:100%; border-collapse:collapse; font:400 .875rem/1.25rem var(--el-font-ui); }\n:root:root:root [data-el-data-table] thead th { color:var(--neutral-12); font-weight:500; background:var(--neutral-3); border-block-end:1px solid var(--border); }\n:root:root:root [data-el-data-table] tbody tr:hover { background:var(--neutral-2); }\n:root:root:root [data-el-segmented-control] { display:inline-flex; align-items:center; flex-wrap:wrap; gap:.25rem; padding:.125rem; border:1px solid var(--border); border-radius:.5rem; background:var(--neutral-2); }\n:root:root:root [data-el-deck] [data-el-segmented-control] button { min-height:2rem; padding-inline:.75rem; margin:0; border:1px solid transparent; border-radius:.25rem !important; background:transparent; }\n:root:root:root [data-el-segmented-control] button[aria-pressed=true] { color:var(--accent-12); background:var(--accent-4); border-color:var(--accent-7); }\n\n/* Shared UX rules for every plugin root (the EL Hub consistency rules):\n * one focus ring, one notice style, one outline style for secondary buttons, one chip height,\n * and busy buttons that keep their label and size (aria-busy only). */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is(button,a,input,select,textarea,summary,[tabindex]):focus-visible {\n  outline:2px solid var(--border-focus,var(--accent-9)); outline-offset:2px;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice) {\n  box-sizing:border-box; padding:1rem; border:1px solid var(--border); border-radius:0;\n  background:var(--neutral-2); color:var(--neutral-12); font-size:.875rem; line-height:1.45;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice):is([role=alert],[data-el-notice=alert]) {\n  border-color:color-mix(in srgb,var(--text-danger,#e5484d) 45%,var(--border));\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]) {\n  background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]):hover:not(:disabled) {\n  background:var(--neutral-4) !important; border-color:var(--border) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) [data-el-badge] {\n  box-sizing:border-box; min-height:1.5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) button[aria-busy=true] { cursor:progress; }\n";
// END shared/buzz-components.css
// BEGIN version: generated by `npm run sync` from shared/versions.json
export const VERSION = 2;
/** Tells EL Hub which version is running: one key in the app's shared storage. Never throws. */
function announceVersion() { try { globalThis.localStorage?.setItem("enrichlayer.plugin-version:enrichlayer.unfurl", JSON.stringify({ v: VERSION, at: Date.now() })); } catch {} }
// END version

export const inject = ["react", "conversation", "host"];

function postId(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return null;
  if (!/^(?:(?:www|mobile|m)\.)?(?:twitter|x)\.com$/.test(url.hostname)) return null;
  const match = /^\/(?:[a-z0-9_]{1,15}|i\/web)\/status(?:es)?\/([1-9]\d{0,19})(?:\/(?:photo|video)\/[1-4])?\/?$/i.exec(url.pathname);
  return match?.[1] ?? null;
}

async function fetchPost(host, id) {
  const endpoint = new URL("https://publish.x.com/oembed");
  endpoint.searchParams.set("url", "https://x.com/i/status/" + id);
  endpoint.searchParams.set("omit_script", "true");
  const response = await host.request({ method: "GET", url: endpoint.href });
  if (response.status !== 200 || response.body.length > 128 * 1024) return null;
  const post = JSON.parse(response.body);
  if (postId(post.url) !== id || typeof post.html !== "string" ||
      typeof post.author_name !== "string" || !post.author_name.trim()) return null;

  // Template contents stay inert. Only text leaves the fragment.
  const template = document.createElement("template");
  template.innerHTML = post.html;
  const paragraph = template.content.querySelector("blockquote.twitter-tweet > p");
  if (!paragraph) return null;
  for (const node of paragraph.querySelectorAll("script, style")) node.remove();
  for (const br of paragraph.querySelectorAll("br")) br.replaceWith("\n");
  const text = paragraph.textContent.trim();
  if (!text) return null;
  const handle = new URL(post.url).pathname.split("/")[1];
  return { author: post.author_name.trim(), handle: handle === "i" ? "" : "@" + handle, text };
}

async function fetchMedia(host, id) {
  // X's public embed widget derives this value from the numeric post ID.
  const token = (Number(id) / 1e15 * Math.PI).toString(36).replace(/[0.]/g, "");
  const response = await host.request({
    url: "https://cdn.syndication.twimg.com/tweet-result?id=" + id + "&lang=en&token=" + token,
    timeoutMs: 10_000,
  });
  if (response.status !== 200 || response.body.length > 512 * 1024) return [];
  const data = JSON.parse(response.body);
  if (data.id_str !== id || data.possibly_sensitive || !Array.isArray(data.mediaDetails)) return [];
  const images = await Promise.allSettled(data.mediaDetails.slice(0, 4).map(async item => {
    if (!["photo", "video", "animated_gif"].includes(item.type)) return null;
    const url = new URL(item.media_url_https);
    if (url.origin !== "https://pbs.twimg.com" || url.username || url.password ||
        !/^\/(?:media|amplify_video_thumb|ext_tw_video_thumb|tweet_video_thumb)\/[\w/-]+\.(?:jpe?g|png|webp)$/i.test(url.pathname)) return null;
    url.search = "?name=small";
    url.hash = "";
    const image = await host.requestBytes({ url: url.href, maxBytes: 1024 * 1024, timeoutMs: 10_000 });
    if (image.status !== 200) return null;
    const type = image.headers["content-type"]?.split(";")[0];
    if (!["image/jpeg", "image/png", "image/webp"].includes(type)) return null;
    return {
      blob: new Blob([image.body], { type }),
      alt: item.ext_alt_text || (item.type === "photo" ? "Post photo" : "Video thumbnail"),
      video: item.type !== "photo",
    };
  }));
  return images.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : []);
}

export function apply(ctx) {
  announceVersion();
  const { createElement: h, useEffect, useState } = ctx.react;
  const posts = new Map();

  function loadPost(id) {
    const cached = posts.get(id);
    if (cached && cached.expires > Date.now()) return cached.result;
    posts.delete(id);
    if (posts.size >= 32) posts.delete(posts.keys().next().value);
    const entry = { expires: Infinity };
    entry.result = fetchPost(ctx.host, id).catch(() => null).then(post => {
      entry.expires = Date.now() + (post ? 5 * 60_000 : 30_000);
      if (post && ctx.host.requestBytes && /\bpic\.(twitter|x)\.com\//i.test(post.text)) {
        post.media = fetchMedia(ctx.host, id).catch(() => []);
      }
      return post;
    });
    posts.set(id, entry);
    return entry.result;
  }

  function PostCard({ id, url, open }) {
    const [post, setPost] = useState(null);
    const [images, setImages] = useState([]);
    useEffect(() => {
      let active = true;
      let previews = [];
      loadPost(id).then(async result => {
        if (!active) return;
        setPost(result);
        const media = await result?.media;
        if (!active || !media?.length) return;
        previews = media.map(item => ({ ...item, src: URL.createObjectURL(item.blob) }));
        setImages(previews);
      });
      return () => {
        active = false;
        for (const item of previews) URL.revokeObjectURL(item.src);
      };
    }, [id]);
    if (!post) return null;

    // A real link, like Buzz's own message links: the host's open() only handles in-app
    // targets, so when it declines (or a modifier key is held) the native click lets Buzz
    // open the post in the default browser.
    return h("a", {
      href: url,
      target: "_blank",
      rel: "noopener noreferrer",
      onClick: event => {
        if (event.defaultPrevented || event.button !== 0 ||
            event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (open?.() === true) event.preventDefault();
      },
      title: "Open post on X",
      style: {
        display: "block", boxSizing: "border-box", width: "100%", maxWidth: "32rem",
        textDecoration: "none",
        minWidth: 0, padding: "12px 16px", borderRadius: 0,
        border: "1px solid var(--border-standard, var(--border, GrayText))",
        background: "var(--surface-panel, Canvas)", color: "var(--text-standard, CanvasText)",
        font: "inherit", fontSize: ".875rem", lineHeight: 1.5, textAlign: "start",
        whiteSpace: "normal", overflowWrap: "anywhere", cursor: "pointer",
        outlineOffset: "-2px",
      },
    },
    h("strong", { dir: "auto" }, post.author),
    h("span", { style: { opacity: 0.75 } }, " ", post.handle, " · X"),
    h("span", {
      dir: "auto",
      style: {
        display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 6,
        overflow: "hidden", whiteSpace: "pre-wrap", marginTop: "4px",
      },
    }, images.length ? post.text.replace(/\s*pic\.(?:twitter|x)\.com\/\w+$/i, "") : post.text),
    images.length > 0 && h("span", {
      style: { display: "grid", gridTemplateColumns: images.length > 1 ? "repeat(2,minmax(0,1fr))" : "minmax(0,1fr)", gap: 4, marginTop: 8 },
    }, images.map(({ src, alt, video }) => h("span", {
      key: src, style: { position: "relative", display: "grid", placeItems: "center" },
    },
    h("img", {
      src, alt,
      onError: () => setImages(current => current.filter(item => item.src !== src)),
      style: { display: "block", width: "100%", maxHeight: "18rem", objectFit: "contain", border: 0 },
    }),
    video && h("span", {
      style: {
        position: "absolute", background: "rgba(0,0,0,.8)", color: "white",
        padding: "6px 12px", fontWeight: 600,
      },
    }, "▶ Watch on X")))));
  }

  ctx.conversation.registerLinkPreview({
    id: "twitter",
    title: "X posts",
    order: -10,
    matches: url => postId(url) !== null,
    component({ url, open }) {
      const id = postId(url);
      return id ? h(PostCard, { key: id, id, url, open }) : null;
    },
  });
}
