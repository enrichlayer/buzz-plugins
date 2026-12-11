// The review links above the reply field. The host owns the draft and opens the selected review.
import { cardAction, type GitLabAccess } from "./gitlab-access";
import type { GitLabConnectionViews } from "./gitlab-connection";
import { gitlabReviewTitle } from "./gitlab";
import { providerCall, reviewRef, type ForgeLink } from "./provider";
import type { ReviewRuntime } from "./runtime";

type Props = Readonly<{ viewer?: string | undefined; links: readonly ForgeLink[]; open(link: ForgeLink): void }>;

export function createComposerReviews(rt: ReviewRuntime, useAccess: GitLabConnectionViews["useGitLabAccess"]) {
  const { React, h, ctx, gitlab, useReviewStyles, decisionIcon } = rt;
  const { useEffect, useRef, useState } = React;

  function ReviewRow({ link, viewer, single, open, access }: Pick<Props, "viewer" | "open"> & { link: ForgeLink; single: boolean; access: GitLabAccess }) {
    const [title, setTitle] = useState<string>();
    useEffect(() => {
      const abort = new AbortController();
      async function readTitle() {
        const api = link.name === "GitLab" && gitlab.reader();
        if (api) {
          try {
            const found = await gitlabReviewTitle(api, link, abort.signal);
            if (found || access.helper !== "present") return found;
          } catch {
            if (abort.signal.aborted || access.helper !== "present") return;
          }
        }
        if (access.helper === "present" && viewer) {
          const result = await providerCall(ctx.host, { action: "read", titleOnly: true, url: link.url, viewer }, abort.signal);
          return result.url === link.url ? result.title : undefined;
        }
      }
      setTitle(undefined);
      void readTitle().then(value => { if (!abort.signal.aborted) setTitle(value?.trim()); }).catch(() => {});
      return () => abort.abort();
    }, [link, viewer, access]);

    const number = (link.name === "GitHub" ? "#" : "!") + link.number;
    const label = "Review " + reviewRef(link) + (title ? " · " + title : "");
    return h("div", { className: single ? "el-composer-review-single" : "el-composer-review-row" },
      h(rt.ReviewButton, { size: "sm", variant: "ghost",
      "aria-label": label, title: label, onClick: () => open(link) },
      h("span", { className: "el-composer-review-number" }, single ? "Review " + number : number),
      title && h("span", { className: "el-composer-review-title" }, title)));
  }

  return function ComposerReviews({ links, viewer, open }: Props) {
    useReviewStyles();
    const access = useAccess();
    const eligible = links.filter(link => cardAction(access, link.name) === "review");
    const [expanded, setExpanded] = useState(false);
    const group = useRef<HTMLDetailsElement>(null);
    const trigger = useRef<HTMLElement>(null);
    function collapse() {
      if (group.current) group.current.open = false;
    }
    useEffect(() => {
      if (!expanded) return;
      function outside(event: PointerEvent) {
        if (event.target instanceof Node && !group.current?.contains(event.target)) collapse();
      }
      document.addEventListener("pointerdown", outside);
      return () => document.removeEventListener("pointerdown", outside);
    }, [expanded]);
    if (!eligible.length) return null;
    if (eligible.length === 1) return h("div", { className: "el-composer-reviews" },
      h(ReviewRow, { key: eligible[0].url, link: eligible[0], viewer, open, access, single: true }));

    function close() {
      collapse();
      trigger.current?.focus();
    }
    return h("details", { className: "el-composer-reviews", ref: group,
      onToggle: event => setExpanded(event.currentTarget.open),
      onBlur: event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) collapse(); },
      onKeyDown: event => {
        if (event.key === "Escape" && expanded) { event.preventDefault(); event.stopPropagation(); close(); }
      } },
      h("summary", { ref: trigger, className: "el-composer-reviews-toggle" },
        "Reviews (" + eligible.length + ")", decisionIcon("M4 6l4 4 4-4")),
      h("div", { role: "group", "aria-label": "Linked reviews", className: "el-composer-review-list" },
        expanded && eligible.map((link, index) => h(React.Fragment, { key: link.url },
          (index === 0 || eligible[index - 1].repo !== link.repo || eligible[index - 1].host !== link.host) &&
            h("div", { className: "el-composer-review-repo" }, link.repo),
          h(ReviewRow, { link, viewer, access, single: false, open: chosen => { close(); open(chosen); } })))));
  };
}
