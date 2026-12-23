// One press answers one question. Answering moves a card on to its next question, whose controls appear in the same place:
// the second click of a double click, or a key that is still held down, would answer that one unread.
import type { KeyboardEvent, MouseEvent } from "react";

function inTextField(target: EventTarget): boolean {
  // An event in a card targets an element in it (the DOM types any event's target as EventTarget).
  return ["INPUT", "TEXTAREA"].includes((target as HTMLElement).tagName);
}
/** For onClickCapture on a card: the second and later clicks of a double click reach no control. */
export function dropRepeatedClick(event: MouseEvent<HTMLElement>): void {
  if (event.detail < 2 || inTextField(event.target)) return;
  event.preventDefault();
  event.stopPropagation();
}
/** For the top of a card's onKeyDown: whether this is a held key that would pick, press or send again. It then does nothing. */
export function dropHeldKey(event: KeyboardEvent<HTMLElement>): boolean {
  const sends = event.key === "Enter" && (event.metaKey || event.ctrlKey);
  if (!event.repeat || !(sends || !inTextField(event.target) && /^(?:Enter| |[1-9a-z])$/i.test(event.key))) return false;
  event.preventDefault();
  return true;
}
