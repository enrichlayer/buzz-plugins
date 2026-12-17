// Modelled on Buzz's message reactions and reply summary: one quiet caption-size line under the message.
const R = "[data-el-helpful]";
export const CSS = `
${R} { display: grid; gap: var(--space-1, 4px); min-width: 0; max-width: 100%; margin-top: var(--space-1, 4px); color: var(--text-subtle, #59636e); font-size: var(--text-caption, 12px); line-height: var(--text-caption--line-height, 16px); }
${R} .el-helpful-line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1, 4px) var(--space-2, 8px); min-width: 0; }
${R} .el-helpful-stars { display: inline-flex; }
${R} .el-helpful-star { display: block; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linejoin: round; }
${R} .el-helpful-star[data-filled] { color: var(--text-standard, #1f2328); fill: currentColor; }
${R} .el-helpful-error { color: var(--text-danger, #cf222e); overflow-wrap: anywhere; }
${R} .el-helpful-note { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2, 8px); max-width: 32rem; margin: 0; }
${R} .el-helpful-note > :first-child { flex: 1 1 12rem; min-width: 0; }
`;
