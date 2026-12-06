// Copied from shared/standard/markdown-parser.d.ts by `npm run sync`: edit it there, then run `npm run sync`.
// Types for markdown-parser.js, a bundle of mdast-util-from-markdown (its license is at the top of that file) that
// linearMessageReferences reads with: the mdast tree fromMarkdown returns without extensions, as far as it is read.
// Every node it builds has a position. A node kind without children says so (children?: undefined), so reading
// `node.children` needs no test of the kind first.

interface Point {
  line: number;
  column: number;
  offset: number;
}
interface Positioned {
  position: { start: Point; end: Point };
}
interface Parent extends Positioned {
  children: MarkdownNode[];
}
interface Literal extends Positioned {
  value: string;
  children?: undefined;
}
interface Childless extends Positioned {
  children?: undefined;
}

export interface Root extends Parent { type: "root" }
export interface Paragraph extends Parent { type: "paragraph" }
export interface Heading extends Parent { type: "heading"; depth: number }
export interface ThematicBreak extends Childless { type: "thematicBreak" }
export interface Blockquote extends Parent { type: "blockquote" }
export interface List extends Parent { type: "list"; ordered?: boolean | null; start?: number | null; spread?: boolean | null }
export interface ListItem extends Parent { type: "listItem"; checked?: boolean | null; spread?: boolean | null }
export interface Html extends Literal { type: "html" }
export interface Code extends Literal { type: "code"; lang?: string | null; meta?: string | null }
export interface Definition extends Childless { type: "definition"; identifier: string; label?: string | null; url: string; title?: string | null }
export interface Text extends Literal { type: "text" }
export interface Emphasis extends Parent { type: "emphasis" }
export interface Strong extends Parent { type: "strong" }
export interface InlineCode extends Literal { type: "inlineCode" }
export interface Break extends Childless { type: "break" }
export interface Link extends Parent { type: "link"; url: string; title?: string | null; identifier?: undefined }
export interface Image extends Childless { type: "image"; url: string; title?: string | null; alt?: string | null }
export interface LinkReference extends Parent { type: "linkReference"; identifier: string; label?: string | null; referenceType: string; url?: undefined }
export interface ImageReference extends Childless { type: "imageReference"; identifier: string; label?: string | null; referenceType: string; alt?: string | null }

/** Any node of the tree. */
export type MarkdownNode = Root | Paragraph | Heading | ThematicBreak | Blockquote | List | ListItem | Html | Code | Definition | Text
  | Emphasis | Strong | InlineCode | Break | Link | Image | LinkReference | ImageReference;

export declare const LinearMarkdown: Readonly<{
  /** The Markdown text as an mdast tree (CommonMark, no extensions). */
  fromMarkdown(value: string): Root;
}>;
