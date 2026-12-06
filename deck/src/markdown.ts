// The Markdown subset the Operator draws (catalog manuals and rich text): inline code, links and emphasis, headings,
// lists, fenced code and paragraphs.
import type { ReactElement, ReactNode, ToggleEvent } from "react";
import type { ElementProps, ManualSection, MarkdownBlock } from "./elements";
import type { DeckRuntime } from "./runtime";
import type { CatalogManualDetail } from "./types";

/** A Markdown source's blocks: fenced code, headings, lists and paragraphs. */
function markdownBlocks(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const fence = /^ {0,3}(`{3,}|~{3,})/;
  const heading = /^(#{1,6})\s+(.+)$/;
  const listItem = /^(?:[-*+] |\d+\. )/;
  const blocks: MarkdownBlock[] = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i++];
    if (!line.trim()) continue;
    const opener = fence.exec(line);
    if (opener) {
      const code: string[] = [];
      const closes = (candidate: string) => {
        const end = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(candidate);
        return end && end[1][0] === opener[1][0] && end[1].length >= opener[1].length;
      };
      while (i < lines.length && !closes(lines[i])) code.push(lines[i++]);
      if (i < lines.length) i++;
      blocks.push({ type: "code", value: code.join("\n") });
    } else if (heading.test(line)) {
      const [, marks, value] = heading.exec(line) ?? ["", "", ""];
      blocks.push({ type: "heading", depth: marks.length, value });
    } else if (listItem.test(line)) {
      const ordered = /^\d/.test(line);
      const pattern = ordered ? /^\d+\. (.*)$/ : /^[-*+] (.*)$/;
      const items = [line.replace(pattern, "$1")];
      while (i < lines.length && pattern.test(lines[i])) items.push(lines[i++].replace(pattern, "$1"));
      blocks.push({ type: "list", ordered, items });
    } else {
      const paragraph = [line];
      while (i < lines.length && lines[i].trim() && !heading.test(lines[i]) && !fence.test(lines[i]) && !listItem.test(lines[i])) paragraph.push(lines[i++]);
      blocks.push({ type: "paragraph", value: paragraph.join("\n") });
    }
  }
  return blocks;
}

/** Markdown drawn with the runtime's React. */
export function createMarkdown(rt: DeckRuntime) {
  const { React, h } = rt;
  const { useMemo, useState } = React;
  // Render the supported Markdown as React text nodes. Links are opt-in HTTP(S); source HTML stays inert.
  function inlineMarkdown(value: string, plain: true): string;
  function inlineMarkdown(value: string, plain?: boolean): string | ReactNode[];
  function inlineMarkdown(value: string, plain = false): string | ReactNode[] {
    const parts = value.split(/(`[^`\n]+`|\[[^\]\n]+\]\([^\s)]+\)|\*\*(?=\S)[^*\n]+?\*\*|(?<!\w)__(?=\S)[^_\n]+?__(?!\w)|(?<![\w*])\*(?=\S)[^*\n]+?\*(?![\w*])|(?<![\w_])_(?=\S)[^_\n]+?_(?![\w_]))/g);
    const result = parts.map((part, key) => {
      if (key % 2 === 0) return part;
      if (part.startsWith("`")) return plain ? part.slice(1, -1) : h("code", { key }, part.slice(1, -1));
      if (part.startsWith("[")) {
        const [, label, url] = /^\[([^\]]+)\]\(([^\s)]+)\)$/.exec(part) ?? ["", "", ""];
        if (plain) return inlineMarkdown(label, true);
        return /^https?:\/\//i.test(url) ? h("a", { key, href: url, target: "_blank", rel: "noopener noreferrer" }, inlineMarkdown(label)) : part;
      }
      const strong = part.startsWith("**") || part.startsWith("__");
      const inner = inlineMarkdown(part.slice(strong ? 2 : 1, strong ? -2 : -1), plain);
      return plain ? inner : h(strong ? "strong" : "em", { key }, inner);
    });
    return plain ? result.join("") : result;
  }

  function renderMarkdownBlock(block: MarkdownBlock, key: string | number, props: ElementProps = {}): ReactElement {
    if (block.type === "code") return h("pre", { key }, h("code", null, block.value));
    if (block.type === "heading") return h(`h${Math.min(block.depth + 1, 6)}`, { key, ...props }, inlineMarkdown(block.value));
    if (block.type === "list") return h(block.ordered ? "ol" : "ul", { key }, block.items.map((item, i) => h("li", { key: i }, inlineMarkdown(item))));
    return h("p", { key }, inlineMarkdown(block.value));
  }

  function RichText({ text }: { text: unknown }): ReactElement {
    return h("div", { className: "el-deck-rich-text" }, markdownBlocks(String(text ?? "").slice(0, 200_000)).map((block, i) => renderMarkdownBlock(block, i)));
  }

  function CatalogManual({ manual, description }: { manual: CatalogManualDetail; description?: string | null | undefined }): ReactElement {
    const id = React.useId();
    const [sourceOpen, setSourceOpen] = useState(false);
    const source = typeof manual.body === "string" ? manual.body : "";
    const { intro, sections } = useMemo(() => {
      const intro: MarkdownBlock[] = [], sections: ManualSection[] = [];
      const blocks = markdownBlocks(source.slice(0, 200_000));
      if (blocks[0]?.type === "heading" && blocks[0].depth === 1 && inlineMarkdown(blocks[0].value, true).trim().toLowerCase() === manual.name.toLowerCase()) blocks.shift();
      let current = intro;
      for (const block of blocks) {
        if (block.type === "heading" && block.depth <= 2) {
          const name = inlineMarkdown(block.value, true).trim();
          const section: ManualSection = { heading: block, name, anchor: `${id}-section-${sections.length}`, body: [] };
          sections.push(section);
          current = section.body;
        } else current.push(block);
      }
      return { intro, sections };
    }, [source, manual.name, id]);
    if (!source.trim()) return h("p", null, "No manual content was provided.");
    const find = (title: string) => sections.find((section) => section.heading.depth === 2 && section.name.toLowerCase() === title);
    const commands = manual.kind === "cli" && find("commands");
    const contributor: ManualSection[] = [], reference: ManualSection[] = [];
    for (const section of sections) {
      if (section === commands) continue;
      const name = section.name.toLowerCase();
      const first = section.body[0]?.value ?? "";
      const scaffold = manual.name === "el-ask" && ((name === "auth" && first.startsWith("The starter scaffold does not wire up auth.")) ||
        (name === "output" && first.startsWith("Output helpers come from the shared ")));
      if (commands && (["development", "publishing", "contributing", "contributor notes"].includes(name) || scaffold)) contributor.push(section);
      else reference.push(section);
    }
    // This contributor paragraph is embedded inside the stock el-ask Commands section.
    // Keep unrecognized paragraphs and all code blocks in their original section.
    const isScaffoldNote = (block: MarkdownBlock) => manual.name === "el-ask" && block.type === "paragraph" && block.value.startsWith("Add new subcommands under `src/commands/` using the `setup<Name>Command(program)` pattern.");
    const commandNotes = commands ? commands.body.filter(isScaffoldNote) : [];
    const renderSection = (section: ManualSection, blocks = section.body) => h("section", { key: section.anchor },
      renderMarkdownBlock(section.heading, "heading", { id: section.anchor, tabIndex: -1 }),
      blocks.map((block, i) => renderMarkdownBlock(block, i)));
    const jump = (section: ManualSection, label: string) => h("a", { href: `#${section.anchor}`, onClick: (event) => {
      if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      const target = event.currentTarget.ownerDocument.getElementById(section.anchor);
      target?.focus();
      target?.scrollIntoView?.({ block: "start" });
    } }, label);
    const scope = find("scope"), when = find("when to use"), outside = find("when not to use");
    const diff = find("mode: code diff"), plan = find("mode: implementation plan");
    const firstSentence = (value: string) => value?.trim().split(/(?<=[.!?])\s+/)[0];
    const reportedFields = (section: ManualSection) => {
      const index = section.body.findIndex((block) => block.type === "paragraph" && block.value.trim().toLowerCase() === "for each finding:");
      const fields = index >= 0 ? section.body[index + 1] : undefined;
      return fields?.type === "list" ? fields.items.map((item) => /^\*\*([^*]+)\*\*/.exec(item)?.[1]).filter(Boolean).join(", ") : "";
    };
    return h("div", { className: "el-deck-rich-text" },
      manual.kind === "skill" && when && outside ? h("section", { "aria-label": "Skill scope and routing" },
        description ? h("p", null, inlineMarkdown(firstSentence(description))) : null,
        outside.body[0]?.type === "list" ? h("p", null, inlineMarkdown(firstSentence(outside.body[0].items[0]))) : null,
        h("nav", { className: "el-deck-row-actions", "aria-label": "Skill guidance" }, scope ? jump(scope, "Scope") : null, jump(when, "When to use"), jump(outside, "When not to use"))) : null,
      manual.kind === "agent" && diff && plan ? h("section", { "aria-label": "Choose a review mode" },
        h("p", null, "Choose the input you have to see what the reviewer inspects and what each finding returns."),
        h("ul", null, ([[diff, "Code diff"], [plan, "Implementation plan"]] satisfies [ManualSection, string][]).map(([section, label]) => {
          const fields = reportedFields(section);
          return h("li", { key: section.anchor }, jump(section, label), fields ? h("span", { className: "el-deck-meta" }, ` · Returns ${fields}`) : null);
        }))) : null,
      intro.map((block, i) => renderMarkdownBlock(block, i)),
      commands ? renderSection(commands, commands.body.filter((block) => !isScaffoldNote(block))) : null,
      reference.map((section) => renderSection(section)),
      contributor.length || commandNotes.length ? h("details", null, h("summary", null, "Contributor notes"),
        commandNotes.map((block, i) => renderMarkdownBlock(block, i)), contributor.map((section) => renderSection(section))) : null,
      source.length > 200_000 ? h("p", { className: "el-deck-meta" }, "The formatted preview shows the first 200,000 characters. Open Original Markdown for the complete manual.") : null,
      h("details", { onToggle: (event: ToggleEvent<HTMLDetailsElement>) => setSourceOpen(event.currentTarget.open) }, h("summary", null, "Original Markdown"),
        sourceOpen ? h("pre", null, h("code", null, source)) : null));
  }

  return { inlineMarkdown, renderMarkdownBlock, RichText, CatalogManual };
}
/** The Markdown renderers (createMarkdown). */
export type DeckMarkdown = ReturnType<typeof createMarkdown>;
