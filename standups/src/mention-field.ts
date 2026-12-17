// A check-in field that offers @-mentions: typing "@" and part of a name lists the daily channel's people under the
// field; Up and Down move, Enter or Tab picks, Escape closes, a click picks. A pick writes "@Name " in the text and
// tells the dialog who it was (mentions.ts turns it into Buzz's mention when the check-in is posted).
import type { ChangeEvent, KeyboardEvent, ReactElement } from "react";
import type { HostContext } from "./types";
import { matchPeople, mentionQuery, type Mentionable } from "./mentions";

/** What a field shows and reports. */
export type MentionFieldProps = Readonly<{
  value: string;
  onChange(value: string): void;
  /** Who can be mentioned here. */
  people: readonly Mentionable[];
  /** A person the field mentioned. */
  onPick(person: Mentionable): void;
  rows: number;
  required: boolean;
  disabled: boolean;
  placeholder: string;
}>;

export function createMentionField(React: HostContext["react"]) {
  const { createElement: h, useRef, useState, useId } = React;
  return function MentionField({ value, onChange, people, onPick, rows, required, disabled, placeholder }: MentionFieldProps): ReactElement {
    const input = useRef<HTMLTextAreaElement>(null);
    const [query, setQuery] = useState<{ start: number; query: string } | null>(null);
    const [active, setActive] = useState(0);
    const listId = useId();
    const options = query ? matchPeople(people, query.query) : [];
    const open = options.length > 0;
    const read = (text: string, caret: number) => { setQuery(mentionQuery(text, caret)); setActive(0); };
    function pick(person: Mentionable) {
      if (!query) return;
      const caret = input.current?.selectionStart ?? value.length;
      const before = value.slice(0, query.start) + "@" + person.name + " ";
      onChange(before + value.slice(caret));
      onPick(person);
      setQuery(null);
      // After React writes the value: the caret goes just past the inserted name.
      requestAnimationFrame(() => { input.current?.focus(); input.current?.setSelectionRange(before.length, before.length); });
    }
    return h("span", { className: "el-mention-field" },
      h("textarea", {
        ref: input, rows, value, required, disabled, placeholder,
        role: "combobox", "aria-autocomplete": "list", "aria-expanded": open, "aria-controls": listId,
        "aria-activedescendant": open ? `${listId}-${active}` : undefined,
        onChange: (e: ChangeEvent<HTMLTextAreaElement>) => { onChange(e.target.value); read(e.target.value, e.target.selectionStart); },
        onSelect: (e: ChangeEvent<HTMLTextAreaElement>) => read(e.target.value, e.target.selectionStart),
        onBlur: () => setQuery(null),
        onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => {
          if (!open) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setActive(i => (i + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
          } else if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault();
            pick(options[active]);
          } else if (e.key === "Escape") {
            // Closes the list, not the dialog.
            e.preventDefault();
            e.stopPropagation();
            setQuery(null);
          }
        },
      }),
      open && h("ul", { id: listId, role: "listbox", className: "el-mention-list", "aria-label": "People" },
        options.map((person, i) => h("li", {
          key: person.pubkey, id: `${listId}-${i}`, role: "option", "aria-selected": i === active,
          // Before the textarea's blur, which would close the list.
          onMouseDown: (e: { preventDefault(): void }) => { e.preventDefault(); pick(person); },
          onMouseEnter: () => setActive(i),
        }, "@" + person.name))));
  };
}
