/*!
MIT License

Copyright (c) 2026 Enrich Layer

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// Annotations for stock Buzz 1.0 (plugin API v1, no build step).
//
// The selection observer deliberately scopes itself to one rendered message.
// Buzz does not expose semantic source ranges, so the reply carries an immutable
// message ID plus exact quote/context rather than pretending DOM offsets are
// canonical Markdown offsets. The visible reply remains useful on mobile.

export { apply } from "./apply";
export { annotationContent, parseAnnotation } from "./marker";
export { annotationSourceMatches, codeBlocks, codeSelectionMatches } from "./source";

export const inject = ["react", "relay", "conversation"];
