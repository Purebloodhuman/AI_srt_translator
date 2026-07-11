/**
 * Parse an SRT file string into an array of subtitle objects.
 * @param {string} srtString - Raw SRT file content
 * @returns {Array<{id: number, startTime: string, endTime: string, text: string}>}
 */
export function parseSRT(srtString) {
  const normalized = srtString.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  const blocks = normalized.split(/\n\n+/);

  const subtitles = [];
  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length < 2) continue;

    const srtIndex = parseInt(lines[0].trim(), 10);
    if (isNaN(srtIndex)) continue;

    const timecodeMatch = lines[1].match(
      /(\d{2}:\d{2}:\d{2}[,.:]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.:]\d{3})/
    );
    if (!timecodeMatch) continue;

    const startTime = timecodeMatch[1].replace('.', ',');
    const endTime = timecodeMatch[2].replace('.', ',');
    const text = lines.slice(2).join('\n').trim();

    subtitles.push({ id: subtitles.length + 1, startTime, endTime, text });
  }

  return subtitles;
}

/**
 * Convert time string (HH:MM:SS,mmm) to milliseconds
 */
export function timeToMs(timeStr) {
  const [hhmmss, ms] = timeStr.split(',');
  const [hh, mm, ss] = hhmmss.split(':').map(Number);
  return hh * 3600000 + mm * 60000 + ss * 1000 + parseInt(ms, 10);
}

/**
 * Convert milliseconds to SRT time string (HH:MM:SS,mmm)
 */
export function msToTime(ms) {
  const totalMs = Math.max(0, Math.round(ms));
  const hh = Math.floor(totalMs / 3600000);
  const mm = Math.floor((totalMs % 3600000) / 60000);
  const ss = Math.floor((totalMs % 60000) / 1000);
  const mmm = totalMs % 1000;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')},${String(mmm).padStart(3, '0')}`;
}

/**
 * Shift a subtitle's timestamps by offsetMs milliseconds
 */
export function shiftTimestamp(subtitle, offsetMs) {
  const startMs = timeToMs(subtitle.startTime) + offsetMs;
  const endMs = timeToMs(subtitle.endTime) + offsetMs;
  return {
    ...subtitle,
    startTime: msToTime(startMs),
    endTime: msToTime(endMs),
  };
}
