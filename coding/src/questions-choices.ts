// A shared question's answer choices (formerly the generated shared/questions block, choices.js): radio or checkbox
// rows, lettered for an Operator question, and the written answer when the question allows one.
import type * as ReactNamespace from "react";
import type { KeyboardEvent, ReactElement } from "react";
import { MAX_OTHER_ARTIFACT_ANSWER, type PromptQuestion } from "./questions-protocol";

/** What a person has picked for one question so far. */
export type QuestionDraft = { selected: string[]; otherSelected: boolean; otherText: string };
/** An option to choose, picked by its value where it has one (its label may then repeat), else by its label. */
export type ChoiceOption = PromptQuestion["options"][number] & { value?: string };
export type AnswerChoicesProps = {
  question: Omit<PromptQuestion, "options"> & { options: readonly ChoiceOption[] };
  draft: QuestionDraft;
  disabled?: boolean;
  lettered?: boolean;
  /** Names the group for a screen reader, where the question is not the card's only one. */
  groupLabel?: string;
  onPick(key: string): void;
  onChooseWritten(on: boolean): void;
  onWrite(text: string): void;
};

export function optionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}
export function operatorOptionText(label: string, index: number): string {
  const text = label.replace(/\s*\(recommended\)$/i, "").trim() || label;
  const prefix = /^([a-i])[.):]\s+(.+)$/is.exec(text);
  return prefix && prefix[1].toUpperCase() === optionLetter(index) ? prefix[2] : text;
}
/** What a draft holds for a picked option. */
export function optionKey(option: ChoiceOption): string {
  return option.value ?? option.label;
}
export function createAnswerChoices(React: typeof ReactNamespace): (props: AnswerChoicesProps) => ReactElement {
  const h = React.createElement;
  return function AnswerChoices({ question, draft, disabled = false, lettered = false, groupLabel, onPick, onChooseWritten, onWrite }: AnswerChoicesProps) {
    const controlId = React.useId();
    const singleRadio = lettered && !question.multiSelect;
    const selectingWithArrows = React.useRef(false);
    const writtenField = React.useRef<HTMLTextAreaElement>(null);
    React.useEffect(() => {
      if (lettered && draft.otherSelected && !selectingWithArrows.current) writtenField.current?.focus();
      selectingWithArrows.current = false;
    }, [draft.otherSelected, lettered]);
    function moveRadio(event: KeyboardEvent<HTMLDivElement>) {
      if (!singleRadio || disabled || event.altKey || event.metaKey || event.ctrlKey) return;
      const keys = ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"];
      if (!keys.includes(event.key)) return;
      const rows = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")];
      const targets: readonly EventTarget[] = rows;
      const index = targets.indexOf(event.target);
      if (index < 0) return;
      event.preventDefault();
      event.stopPropagation();
      const direction = keys.indexOf(event.key) < 2 ? -1 : 1;
      const next = (index + direction + rows.length) % rows.length;
      rows[next].focus();
      if (next === question.options.length) {
        selectingWithArrows.current = !draft.otherSelected;
        onChooseWritten(true);
      } else if (!draft.selected.includes(optionKey(question.options[next]))) {
        onPick(optionKey(question.options[next]));
      }
    }
    return h(
      React.Fragment,
      null,
      h(
        "div",
        {
          role: question.multiSelect ? "group" : "radiogroup",
          "aria-label": groupLabel ?? (question.multiSelect ? "Choose one or more answers" : "Choose an answer"),
          className: "el-choice-question-options",
          onKeyDown: moveRadio
        },
        question.options.map((option, optionIndex) => {
          const checked = draft.selected.includes(optionKey(option));
          const optionId = `${controlId}-option-${optionIndex}`;
          const describedBy = [option.description && `${optionId}-description`, option.preview && `${optionId}-preview`].filter(Boolean).join(" ");
          return h(
            "div",
            { key: optionKey(option), className: "el-choice-option-wrap" },
            h(
              "button",
              {
                type: "button",
                role: question.multiSelect ? "checkbox" : "radio",
                "aria-checked": checked,
                tabIndex: singleRadio ? checked || !draft.selected.length && !draft.otherSelected && optionIndex === 0 ? 0 : -1 : void 0,
                "aria-describedby": describedBy || void 0,
                "data-question-option": "",
                "data-selected": checked ? "true" : void 0,
                disabled,
                onClick: () => {
                  if (!singleRadio || !checked) onPick(optionKey(option));
                }
              },
              lettered ? h("span", { className: "el-operator-letter" }, optionLetter(optionIndex) + ".") : null,
              lettered ? h(
                "span",
                { className: "el-operator-option-text" },
                operatorOptionText(option.label, optionIndex),
                option.recommended || /\(recommended\)$/i.test(option.label) ? h("small", null, "Recommended") : null
              ) : option.label
            ),
            option.description ? h("p", { id: `${optionId}-description` }, option.description) : null,
            option.preview ? h("pre", { id: `${optionId}-preview` }, option.preview) : null
          );
        }),
        question.allowOther ? h(
          "button",
          {
            type: "button",
            role: question.multiSelect ? "checkbox" : "radio",
            "aria-checked": draft.otherSelected,
            tabIndex: singleRadio ? draft.otherSelected ? 0 : -1 : void 0,
            "data-question-option": "",
            "data-selected": draft.otherSelected ? "true" : void 0,
            disabled,
            onClick: () => {
              if (!singleRadio || !draft.otherSelected) onChooseWritten(!draft.otherSelected);
            }
          },
          lettered ? h("span", { className: "el-operator-letter" }, optionLetter(question.options.length) + ".") : null,
          lettered ? "Write another answer" : "Other…"
        ) : null
      ),
      draft.otherSelected ? h("textarea", {
        rows: 3,
        maxLength: MAX_OTHER_ARTIFACT_ANSWER,
        value: draft.otherText,
        disabled,
        ref: writtenField,
        "data-question-other": "",
        "aria-label": `Other answer for ${question.header}`,
        onInput: (event) => onWrite(event.currentTarget.value)
      }) : null
    );
  };
}
