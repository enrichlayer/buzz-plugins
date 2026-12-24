// The changed files of a review: a list with each file's added and removed lines, one tab stop and arrow keys, drawn
// in place beside a provider's diff and inside a popover in a change review's toolbar. Rows are modelled on Buzz's
// NavigationItem (row height, radius, hover and selection), which cannot be used itself: each one is its own tab stop.
import type { KeyboardEvent, ReactNode } from "react";
import type { ReviewRuntime } from "./runtime";
import type { DiffFile } from "./types";

/** A file as the list draws it: a change review's file, or a provider's, which may have no complete text diff. */
export type ListedFile = Readonly<Pick<DiffFile, "path" | "oldPath" | "newPath"> & { rows?: DiffFile["rows"]; partial?: boolean }>;

/** Lists longer than this get a filter; shorter ones are read at a glance. */
const FILTER_FROM = 9;

/** A file's added and removed lines. A diff's rows never change once read, so each is counted once. */
const counted = new WeakMap<ListedFile, Readonly<{ added: number; removed: number }>>();
export function lineCounts(file: ListedFile) {
  const known = counted.get(file);
  if (known) return known;
  let added = 0, removed = 0;
  for (const row of file.rows ?? []) {
    if (row.type === "new") added++;
    else if (row.type === "old") removed++;
  }
  const counts = { added, removed };
  counted.set(file, counts);
  return counts;
}

/** A path as its file name and the folder it is in. */
export function splitPath(path: string) {
  const cut = path.lastIndexOf("/") + 1;
  return { name: path.slice(cut), folder: path.slice(0, Math.max(0, cut - 1)) };
}

/** What happened to the file, where it is more than an edit. */
export function fileChange(file: ListedFile) {
  if (file.oldPath === null) return "New";
  if (file.newPath === null) return "Deleted";
  return file.oldPath && file.newPath && file.oldPath !== file.newPath ? "Renamed" : "";
}

const lines = (count: number) => count + (count === 1 ? " line" : " lines");

/** The row's name for a screen reader: what the row shows, in words. */
function rowName(file: ListedFile, changed: boolean, viewed: boolean) {
  const { added, removed } = lineCounts(file);
  return [file.path, fileChange(file), file.partial ? "no complete text diff" : lines(added) + " added, " + lines(removed) + " removed",
    changed && "changed since your saved progress", viewed && "viewed"].filter(Boolean).join(", ");
}

export function createFileViews(rt: ReviewRuntime) {
  const { React, h, decisionIcon } = rt;
  const { Badge, Popover, SearchField } = rt.controls;
  const { useEffect, useRef, useState } = React;

  /** Added and removed lines, or that the provider sent no complete text for them. Words for a screen reader are the caller's. */
  function LineCounts({ file }: Readonly<{ file: ListedFile }>) {
    const { added, removed } = lineCounts(file);
    return h("span", { className: "el-file-counts", "aria-hidden": true }, file.partial ? "No text diff"
      : [h("span", { key: "added", "data-added": "" }, "+" + added), h("span", { key: "removed", "data-removed": "" }, "−" + removed)]);
  }

  type FileListProps = Readonly<{ files: readonly ListedFile[]; value: string; onChoose(path: string): void;
    /** Files new or changed since the saved pass, and files marked viewed, where the caller tracks them. */
    changed?: ReadonlySet<string> | null | undefined; viewed?: ReadonlySet<string> | undefined;
    /** Opened from a button: focus starts in the list, and the filter always shows. */
    menu?: boolean }>;
  function FileList({ files, value, onChoose, changed, viewed, menu = false }: FileListProps) {
    const [filter, setFilter] = useState("");
    // The row that Tab reaches: the last one focused, else the chosen file, else the first.
    const [active, setActive] = useState(value);
    useEffect(() => setActive(value), [value]);
    const root = useRef<HTMLDivElement>(null);
    const wanted = filter.trim().toLowerCase();
    const shown = files.filter(f => f.path.toLowerCase().includes(wanted));
    const stop = shown.some(f => f.path === active) ? active : shown.some(f => f.path === value) ? value : shown[0]?.path;
    const options = () => [...root.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []];
    useEffect(() => {
      const list = root.current?.querySelector<HTMLElement>('[role="listbox"]');
      const row = options().find(o => o.getAttribute("aria-selected") === "true");
      if (menu) (row ?? options()[0])?.focus();
      // Bring the chosen row into the list's own view, never scrolling what is around it.
      else if (list && row && (row.offsetTop < list.scrollTop || row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)) list.scrollTop = row.offsetTop;
    }, [value]);
    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
      // Shortcuts are Buzz's or the system's; a key that confirms composed text (229 in WebKit) belongs to the field.
      if (event.metaKey || event.ctrlKey || event.altKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
      const rows = options();
      const at = rows.findIndex(row => row === event.target);
      if (at < 0) {
        // From the filter: down into the list; Enter takes the first match.
        if (event.key === "ArrowDown" && rows.length) { event.preventDefault(); rows[0].focus(); }
        else if (event.key === "Enter" && wanted && shown[0] && (event.target as Element).tagName === "INPUT") { event.preventDefault(); onChoose(shown[0].path); }
        return;
      }
      const to = event.key === "ArrowDown" ? Math.min(at + 1, rows.length - 1) : event.key === "ArrowUp" ? Math.max(at - 1, 0) :
        event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 : -1;
      if (to >= 0) { event.preventDefault(); rows[to].focus(); }
      else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onChoose(shown[at].path); }
    }
    return h("div", { ref: root, className: "el-file-list", onKeyDown },
      (menu || files.length >= FILTER_FROM) && h(SearchField, { value: filter, onValueChange: setFilter, label: "Filter changed files", placeholder: "Find a file…", variant: "compact" }),
      shown.length ? h("div", { role: "listbox", "aria-label": "Changed files", className: "el-file-rows" }, shown.map((file, i) => {
        const { name, folder } = splitPath(file.path);
        const isChanged = changed?.has(file.path) ?? false, isViewed = viewed?.has(file.path) ?? false;
        const state = fileChange(file);
        return h("div", { key: shown[i - 1]?.path === file.path ? file.path + " " + i : file.path, role: "option", className: "el-file-row", "aria-selected": file.path === value, "aria-label": rowName(file, isChanged, isViewed),
          title: file.path, tabIndex: file.path === stop ? 0 : -1, onFocus: () => setActive(file.path), onClick: () => onChoose(file.path) },
          h("span", { className: "el-file-name" }, h("span", null, name), (state || folder) && h("span", { className: "el-file-folder" }, [state, folder].filter(Boolean).join(" · "))),
          isChanged && h(Badge, null, "Changed"),
          isViewed && h("span", { className: "el-file-viewed" }, decisionIcon("M2 8l4 4 8-8")),
          h(LineCounts, { file }));
      })) : h("p", { role: "status", className: "el-file-none" }, "No matching files."));
  }

  /** The list behind a button naming the open file, for a toolbar. Choosing a file closes it and returns focus to the button. */
  function FilePicker({ files, value, onChange, viewed }: Readonly<{ files: readonly ListedFile[]; value: string; onChange(path: string): void; viewed?: ReadonlySet<string> | undefined }>) {
    const [open, setOpen] = useState(false);
    const fallback = useRef<HTMLDetailsElement>(null);
    const { name } = splitPath(value);
    const list = (choose: (path: string) => void): ReactNode => h(FileList, { files, value, viewed, menu: true, onChoose: choose });
    if (Popover) return h(Popover, { label: name, "aria-label": "Changed file: " + value, icon: decisionIcon("M4 6l4 4 4-4"), size: "wide", open, onOpenChange: setOpen },
      list(path => { onChange(path); setOpen(false); }));
    const close = () => { const picker = fallback.current; if (picker) { picker.open = false; picker.querySelector("summary")?.focus(); } };
    return h("details", { className: "el-file-picker", ref: fallback, onToggle: e => setOpen(e.currentTarget.open), onKeyDown: e => { if (e.key === "Escape") close(); } },
      h("summary", { "aria-label": "Changed file: " + value }, decisionIcon("M4 2h5l3 3v9H4zM9 2v4h3"), h("span", { title: value }, name), decisionIcon("M4 6l4 4 4-4")),
      open && h("div", { className: "el-file-menu" }, list(path => { onChange(path); close(); })));
  }
  return { FileList, FilePicker, LineCounts };
}
export type FileViews = ReturnType<typeof createFileViews>;
