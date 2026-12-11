const HEBREW_RE = /[\u0590-\u05FF]/;

/**
 * Satori renders glyphs strictly LTR without Unicode BiDi reordering.
 * Convert strings containing Hebrew characters into visual LTR order so they read naturally RTL.
 */
export function toVisualRtl(text: string): string {
  if (!HEBREW_RE.test(text)) return text;

  // Tokenize into Hebrew words, Latin/number runs, and separators
  const tokens = text.match(/[\u0590-\u05FF]+|[A-Za-z0-9][A-Za-z0-9._:/-]*|[^\u0590-\u05FFA-Za-z0-9]+/g);
  if (!tokens) return text;

  return tokens
    .map((token) => (/[A-Za-z0-9]/.test(token) ? token : token.split('').reverse().join('')))
    .reverse()
    .join('');
}
