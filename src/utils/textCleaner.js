/**
 * Text cleaning utilities for pre-processing subtitles before translation.
 */

/**
 * Remove ♪ / ♫ music symbols and lines that contain only music notation.
 */
export function removeSongSymbols(text) {
  // Remove lines that are purely music (e.g. "♪ ♪", "♪~", etc.)
  const lines = text.split('\n').filter((line) => {
    const stripped = line.replace(/[♪♫~\s]/g, '');
    return stripped.length > 0;
  });
  // Remove remaining ♪ / ♫ characters inline
  return lines.map((l) => l.replace(/[♪♫]/g, '').trim()).join('\n').trim();
}

/**
 * Remove content inside brackets: [...], (...), {...}
 * Also removes the surrounding brackets themselves.
 */
export function removeBrackets(text) {
  return text
    .replace(/\[.*?\]/gs, '')
    .replace(/\(.*?\)/gs, '')
    .replace(/\{.*?\}/gs, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Remove <i> and </i> italic HTML tags (keeps inner text).
 */
export function removeItalicTags(text) {
  return text.replace(/<\/?i>/gi, '').trim();
}

/**
 * Apply all selected cleaning options to a subtitle's text.
 * @param {string} text
 * @param {{ removeSongSymbols: boolean, removeBrackets: boolean, removeItalicTags: boolean }} options
 * @returns {string}
 */
export function cleanText(text, options) {
  let result = text;
  if (options.removeSongSymbols) result = removeSongSymbols(result);
  if (options.removeBrackets) result = removeBrackets(result);
  if (options.removeItalicTags) result = removeItalicTags(result);
  return result;
}

/**
 * Apply cleaning to an array of subtitle objects.
 * Returns new array with cleaned text (original subtitles unmodified).
 */
export function cleanSubtitles(subtitles, options) {
  return subtitles.map((s) => {
    const cleaned = cleanText(s.text, options);
    return {
      ...s,
      text: cleaned.length === 0 ? ' ' : cleaned,
    };
  });
}
