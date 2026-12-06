// The types of apply's `h`: React.createElement that wraps a labelled form field in its label (see apply).
import type { AllHTMLAttributes, Attributes, ChangeEvent, ClassAttributes, ComponentClass, InputEvent, ReactElement, ReactNode, SVGAttributes } from "react";

/** A component h draws: a function of its props (ours, the charts', React.Fragment) or a class component from Buzz. */
export type Drawn<P> = ((props: P) => ReactNode | Promise<ReactNode>) | ComponentClass<P>;
/** What h reads of an element's props: a form field's label, type and whether it is required, and its key. */
export type FieldProps = Attributes & { "aria-label"?: string | null; type?: string | null; required?: boolean | null };
/** data-* attributes, which the deck's styles and tests select on. */
export type DataAttributes = { [attribute: `data-${string}`]: string | number | boolean | undefined };
/** Props that may also be null, which React draws as absent (the deck passes text(...) results, null when missing). */
export type OrNull<T> = { [K in keyof T]?: T[K] | null };
/** An HTML or SVG element's props. */
export type ElementProps = OrNull<ClassAttributes<Element> & AllHTMLAttributes<Element> & SVGAttributes<Element> & DataAttributes>;
/** h's calls: a component with its props, or an element by tag name. */
export interface CreateElement {
  <P extends {}>(type: Drawn<P>, props?: (Attributes & P) | null, ...children: ReactNode[]): ReactElement;
  (type: string, props?: ElementProps | null, ...children: ReactNode[]): ReactElement;
}
/** A block of the Markdown subset the deck draws (catalog manuals and rich text). A field another kind has is absent. */
export type MarkdownBlock =
  | { type: "code"; value: string; depth?: undefined; ordered?: undefined; items?: undefined }
  | { type: "heading"; depth: number; value: string; ordered?: undefined; items?: undefined }
  | { type: "list"; ordered: boolean; items: string[]; value?: undefined; depth?: undefined }
  | { type: "paragraph"; value: string; depth?: undefined; ordered?: undefined; items?: undefined };
/** A manual's section: its heading (level 1 or 2), plain name, anchor and the blocks under it. */
export type ManualSection = { heading: MarkdownBlock; name: string; anchor: string; body: MarkdownBlock[] };
/** A table column: its heading, or its heading and whether its cells are numbers. */
export type TableColumn = string | { label: string; numeric?: boolean };
/** A group of rows under its own label. */
export type TableGroup = { id: string; label: ReactNode; rows: ReactNode };
export type TableProps = {
  label: string;
  columns: readonly TableColumn[];
  children?: ReactNode;
  groups?: readonly TableGroup[] | null | undefined;
  className?: string;
  responsiveRows?: boolean;
};
/** What Table reads of a row or cell element's props. */
export type CellProps = { children?: ReactNode; colSpan?: number; "data-numeric"?: string | undefined };
/** An input event of a form field, whose target is that field (the deck reads event.target.value). */
export type FieldInputEvent<T extends Element> = InputEvent<T> & { target: T };
/** A change event of a form field, whose target is that field. */
export type FieldChangeEvent<T extends Element> = ChangeEvent<T> & { target: T };
