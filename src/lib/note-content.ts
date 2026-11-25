// Note content is stored in `materials.content`. Notes written before the rich
// editor are plain text; newer ones are HTML produced by the Tiptap editor
// (paragraphs plus bold/italic/underline/highlight marks only).

const noteHtmlPattern = /^\s*<(p|h[1-6]|ul|ol|blockquote|pre)[\s>]/i;

export function isNoteHtml(content: string) {
  return noteHtmlPattern.test(content);
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Converts an old plain-text note into editor HTML, one paragraph per line.
export function noteContentToHtml(content: string | null | undefined) {
  if (!content) return "";
  if (isNoteHtml(content)) return content;
  return content
    .split(/\r?\n/)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}

function decodeEntities(text: string) {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

// Plain text for card previews and search. Regex-based (no DOM) so it also
// runs during server rendering.
export function noteContentToPlainText(content: string | null | undefined) {
  if (!content) return "";
  if (!isNoteHtml(content)) return content;
  return decodeEntities(
    content
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|h[1-6]|li|blockquote|pre)>/gi, "\n")
      .replace(/<[^>]*>/g, ""),
  ).replace(/\n+$/, "");
}

// Link targets whose visible text may differ from the URL.
export function extractNoteHrefs(content: string | null | undefined) {
  if (!content || !isNoteHtml(content)) return [];
  return Array.from(content.matchAll(/href="([^"]+)"/gi), (match) => decodeEntities(match[1]));
}
