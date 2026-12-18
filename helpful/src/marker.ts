// The line an agent ends an answer with, so that the answer can be rated:
//
//   [//]: # (agent-answer:v1 {"prompt_version":"p1","model":"m1","tools_called":["search"]})
//
// It is a Markdown link definition, which Buzz draws as nothing. A definition cannot interrupt a paragraph, so the
// agent leaves a blank line before it; without one Buzz shows the line as text, and it is not read as a marker here.
import { isPlainObject, parseJson } from "./standard/json";

/** What an agent says about how it made an answer. */
export type AnswerMarker = Readonly<{ promptVersion: string; model: string; tools: readonly string[] }>;

export const MAX_MARKER_LENGTH = 4096;
export const MAX_VALUE_LENGTH = 128;
export const MAX_TOOLS = 64;
const LINE = /^\[\/\/\]: # \(agent-answer:v1 (\{.*\})\)$/;
const VALUE = /^[A-Za-z0-9._:/-]+$/;
const FIELDS = ["model", "prompt_version", "tools_called"];

const isValue = (value: unknown): value is string =>
  typeof value === "string" && value.length <= MAX_VALUE_LENGTH && VALUE.test(value);

/** The marker that ends a message, or null when it has none or it is not exactly the form above. */
export function answerMarker(content: string): AnswerMarker | null {
  const text = content.trimEnd();
  const start = text.lastIndexOf("\n") + 1;
  if (start === 0 || text.length - start > MAX_MARKER_LENGTH) return null;
  if (!/\n[ \t]*\r?\n$/.test(text.slice(0, start))) return null;
  const json = LINE.exec(text.slice(start))?.[1];
  if (json === undefined) return null;
  let body: unknown;
  try {
    body = parseJson(json);
  } catch {
    return null;
  }
  if (!isPlainObject(body) || Object.keys(body).sort().join() !== FIELDS.join()) return null;
  const { prompt_version: promptVersion, model, tools_called: tools } = body;
  if (!isValue(promptVersion) || !isValue(model)) return null;
  if (!Array.isArray(tools) || tools.length > MAX_TOOLS || !tools.every(isValue)) return null;
  return { promptVersion, model, tools };
}
