// The tabs of a question card that asks more than one thing: one per question, checked once it has an answer.
import type * as ReactNamespace from "react";
import type { ReactElement } from "react";

export type QuestionTab = { id: string; header: string; answered: boolean };
export type QuestionTabsProps = {
  tabs: readonly QuestionTab[];
  active: number;
  disabled: boolean;
  /** Names the tabs and the panel they control: <controlId>-tab-<index> and <controlId>-panel. */
  controlId: string;
  onSelect(index: number): void;
};

export function createQuestionTabs(React: typeof ReactNamespace): (props: QuestionTabsProps) => ReactElement {
  const h = React.createElement;
  return function QuestionTabs({ tabs, active, disabled, controlId, onSelect }: QuestionTabsProps) {
    return h(
      "div",
      { role: "tablist", "aria-label": "Questions", "data-segments": "", className: "el-choice-tabs" },
      tabs.map(({ id, header, answered }, index) => h("button", {
        key: id,
        type: "button",
        role: "tab",
        id: `${controlId}-tab-${index}`,
        "aria-selected": index === active,
        "aria-controls": `${controlId}-panel`,
        tabIndex: index === active ? 0 : -1,
        disabled,
        onClick: () => onSelect(index),
        "aria-label": `${header}${answered ? ", answered" : ""}`
      }, answered ? h("svg", { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, "aria-hidden": true }, h("path", { d: "m5 12 4 4L19 6" })) : null, header))
    );
  };
}
