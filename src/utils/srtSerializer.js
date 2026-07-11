/**
 * Serialize an array of subtitle objects back to SRT format string.
 * @param {Array<{id: number, startTime: string, endTime: string, text: string}>} subtitles
 * @returns {string}
 */
export function serializeSRT(subtitles) {
  return subtitles
    .map((s, idx) => `${idx + 1}\n${s.startTime} --> ${s.endTime}\n${s.text}`)
    .join('\n\n') + '\n';
}

/**
 * Trigger a browser download of a text file.
 * @param {string} content
 * @param {string} filename
 */
export function downloadSRT(content, filename) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
