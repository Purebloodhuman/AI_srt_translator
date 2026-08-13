import { GoogleGenAI } from '@google/genai';

/**
 * Rate-limited Gemini client with batching, concurrency control, retry,
 * structured JSON output, and missing-entry recovery.
 */

// ─── Retry config ─────────────────────────────────────────────────────────────
const MAX_RETRIES    = 3;
const BASE_DELAY_MS  = 1000;
const MAX_DELAY_MS   = 30000;
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

// ─── Gemini SDK instance cache (one per API key) ─────────────────────────────
const genAICache = new Map();

function getGenAI(apiKey) {
  if (!genAICache.has(apiKey)) {
    genAICache.set(apiKey, new GoogleGenAI({ apiKey }));
  }
  return genAICache.get(apiKey);
}

// ─── Rate limiter (sliding window) ───────────────────────────────────────────
/**
 * Every API call — including retries and missing-entry re-requests — must
 * acquire a slot. This keeps the total request rate under the configured RPM.
 */
class RateLimiter {
  constructor(rpm) {
    this.rpm = rpm;
    this.timestamps = [];
  }

  async waitForSlot() {
    const windowMs = 60000;
    while (true) {
      const now = Date.now();
      this.timestamps = this.timestamps.filter((t) => now - t < windowMs);

      if (this.timestamps.length < this.rpm) {
        this.timestamps.push(now);
        return;
      }

      const oldest = this.timestamps[0];
      const wait = windowMs - (now - oldest) + 150;
      await new Promise((res) => setTimeout(res, wait));
    }
  }
}

// ─── Semaphore ────────────────────────────────────────────────────────────────
class Semaphore {
  constructor(limit) {
    this.limit = limit;
    this.count = 0;
    this.queue = [];
  }

  async acquire() {
    if (this.count < this.limit) { this.count++; return; }
    await new Promise((res) => this.queue.push(res));
    this.count++;
  }

  release() {
    this.count--;
    if (this.queue.length > 0) this.queue.shift()();
  }
}

// ─── Error helpers ────────────────────────────────────────────────────────────
function getStatusCode(err) {
  return err?.status ?? err?.statusCode ?? err?.response?.status ?? null;
}

function isRetryable(err) {
  const code = getStatusCode(err);
  if (code !== null) return RETRYABLE_STATUSES.has(code);
  const msg = (err?.message || '').toLowerCase();
  return msg.includes('fetch') || msg.includes('network') || msg.includes('timeout');
}

function backoffMs(attempt) {
  return Math.min(BASE_DELAY_MS * Math.pow(2, attempt), MAX_DELAY_MS);
}

// ─── Shared config ────────────────────────────────────────────────────────────
// #2 — System instruction lives separately from the user content.
// This gives the model cleaner role/rules separation and better guideline adherence.
const getSystemInstruction = (targetLanguage) => `You are a professional subtitle translator specializing in ${targetLanguage} language.

Rules:
- Use natural, conversational ${targetLanguage} appropriate to the tone and context of the dialogue
- Use formal register for formal/professional speech; casual register for casual dialogue
- Preserve character names and proper nouns exactly as given
- Keep translations concise to fit subtitle timing
- Each subtitle may contain multiple display lines joined by [NL] — preserve [NL] at the same positions in your translation
- CRITICAL: Sentences are often split across multiple subtitles. You MUST translate each subtitle snippet exactly as it corresponds to its specific ID. DO NOT combine translations for multiple IDs into a single ID. If an English sentence is split across ID 11 and 12, translate the first half in ID 11 and the second half in ID 12. DO NOT shift translations to different IDs.
- You MUST return a valid JSON object and nothing else.
- The JSON object MUST start with { and end with }.
- Keys are the subtitle numbers as strings (e.g. "1", "2", "3").
- Values are the ${targetLanguage} translation strings.
- Use double quotes for all keys and values. Escape any double quotes inside values with \\".
- Do NOT include markdown, code fences, or any text outside the JSON object.
- You MUST include a translation for EVERY subtitle number provided — do not skip any.`;

// #4 — Low temperature for consistency and reduced hallucination
const GENERATION_CONFIG = {
  temperature: 0.3,
  // Note: responseMimeType:'application/json' is intentionally omitted.
  // flash-lite and some other models don't honour it reliably and produce
  // malformed responses. We enforce JSON via the system instruction instead
  // and use a robust multi-layer fallback parser.
};

// ─── Text helpers ─────────────────────────────────────────────────────────────
const encodeNL = (t) => t.replace(/\n/g, '[NL]');
const decodeNL = (t) => t.replace(/\[NL\]/g, '\n');

function buildPrompt(items, contextLines = [], targetLanguage) {
  let prompt = '';

  if (contextLines.length > 0) {
    prompt += `STORY CONTEXT (preceding dialogue — read for context only, DO NOT translate):\n`;
    prompt += contextLines.map((text) => `- ${encodeNL(text)}`).join('\n');
    prompt += '\n\n';
  }

  prompt += `Translate the values of the following JSON object to ${targetLanguage}.\n`;
  prompt += `Return ONLY a valid JSON object with the EXACT same keys.\n\n`;
  
  const inputJson = {};
  items.forEach(({ id, text }) => {
    inputJson[String(id)] = encodeNL(text);
  });
  
  prompt += JSON.stringify(inputJson, null, 2);
  return prompt;
}

/**
 * Parse the raw model response into a { "1": "...", "2": "..." } map.
 * Uses a 4-layer fallback strategy so partial or malformed responses
 * still yield as many translations as possible instead of failing outright.
 */
function parseJsonResponse(raw) {
  let text = raw.trim();

  // Layer 0: strip markdown code fences if present
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

  // Layer 1: direct JSON.parse (happy path)
  try {
    const result = JSON.parse(text);
    if (result && typeof result === 'object') {
      return result;
    }
  } catch { /* ignore */ }

  // Layer 2: extract the first [...] or {...} block via regex and parse that
  const blockMatch = text.match(/[{[][\s\S]*[}\]]/);
  if (blockMatch) {
    try {
      const result = JSON.parse(blockMatch[0]);
      if (result && typeof result === 'object') {
        return result;
      }
    } catch { /* ignore */ }

    // Layer 3: the JSON may be truncated — try closing it with "}  and }
    try {
      const fixed = blockMatch[0].replace(/,?\s*$/, '') + '"}';
      const result = JSON.parse(fixed);
      if (result && typeof result === 'object') return result;
    } catch { /* ignore */ }
  }

  // Layer 4: fall back to numbered-line parsing (the pre-JSON format)
  // Handles responses like: 1. မင်္ဂလာပါ\n2. ကျေးဇူးတင်ပါတယ်
  // JSON parse failed — falling back to numbered-line parser
  const fallback = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^["']?(\d+)["']?[.:\s]+(.+)/);
    if (m) fallback[m[1]] = m[2].trim().replace(/["',]+$/, '');
  }
  return fallback;
}

// ─── Single Gemini API call ───────────────────────────────────────────────────
/**
 * Makes ONE generateContent call for the given items.
 * items: Array<{ index: number (1-based), text: string }>
 * Returns a map: { "1": "translation", ... }
 */
async function geminiCall(items, apiKey, modelName, contextLines = [], targetLanguage) {
  const ai = getGenAI(apiKey);

  const response = await ai.models.generateContent({
    model: modelName,
    contents: buildPrompt(items, contextLines, targetLanguage),
    config: {
      systemInstruction: getSystemInstruction(targetLanguage),
      ...GENERATION_CONFIG,
    },
  });

  const json = parseJsonResponse(response.text);

  // Validate: check that response keys match requested IDs
  const requestedIds = new Set(items.map((it) => String(it.id)));
  const responseKeys = new Set(Object.keys(json));
  const extraKeys = [...responseKeys].filter((k) => !requestedIds.has(k));
  if (extraKeys.length > 0) {
    // Model returned unexpected keys — silently ignore
  }

  return json;
}

// ─── Core translate with missing-entry recovery (#8) ─────────────────────────
/**
 * Translates one batch. After the initial call, checks for missing entries and
 * re-requests only those (each re-request also counts toward RPM).
 *
 * @param {Array}  batch        - Array of subtitle objects for this batch
 * @param {string} apiKey
 * @param {string} modelName
 * @param {RateLimiter} rateLimiter  - shared rate limiter (re-requests use it)
 * @returns {Array<{id, translatedText}>}
 */
async function callGemini(batch, apiKey, modelName, rateLimiter, contextLines = [], targetLanguage) {
  // Use exact SRT IDs as JSON keys to force strict 1:1 mapping and prevent shifting
  const items = batch.map((s) => ({ id: s.id, text: s.text }));

  // Initial call (RPM slot already acquired by translateBatchWithRetry)
  const json = await geminiCall(items, apiKey, modelName, contextLines, targetLanguage);

  let translations = [];

  // Auto-correct shifted keys:
  if (Array.isArray(json)) {
    // Model returned a plain JSON array instead of an object mapping. Map 1-to-1.
    translations = batch.map((s, i) => {
      const val = json[i];
      return val ? decodeNL(String(val).trim()) : null;
    });
  } else {
    // Model returned an object. Check if it completely missed the expected keys.
    const expectedKeys = items.map(it => String(it.id));
    const actualKeys = Object.keys(json);
    const hasAnyExpectedKey = expectedKeys.some(k => json[k] !== undefined);

    if (!hasAnyExpectedKey && actualKeys.length === expectedKeys.length && actualKeys.length > 0) {
      // The model completely ignored our IDs (e.g. gave us 1, 2, 3 instead of 8, 9, 10).
      // Since the length exactly matches, we safely map them in numerical order.
      const sortedKeys = actualKeys.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
      translations = batch.map((s, i) => {
        const val = json[sortedKeys[i]];
        return val ? decodeNL(String(val).trim()) : null;
      });
    } else {
      // Normal matching by ID
      translations = batch.map((s) => {
        const val = json[String(s.id)];
        return val ? decodeNL(String(val).trim()) : null;
      });
    }
  }

  // #8 — Find any entries the model skipped
  const missingItems = [];
  batch.forEach((s, i) => {
    if (translations[i] === null) {
      missingItems.push({ id: s.id, text: s.text, batchIdx: i });
    }
  });

  if (missingItems.length > 0) {

    // Re-request counts toward RPM
    await rateLimiter.waitForSlot();

    try {
      // Re-request using the original SRT IDs
      const retryItems = missingItems.map((m) => ({ id: m.id, text: m.text }));
      const retryJson = await geminiCall(retryItems, apiKey, modelName, [], targetLanguage);

      retryItems.forEach((m, i) => {
        const val = retryJson[String(m.id)];
        if (val) {
          translations[missingItems[i].batchIdx] = decodeNL(val.trim());
        }
      });
    } catch {
      // Re-request failed — remaining nulls will fall back to original text below
    }
  }

  return batch.map((s, i) => ({
    id: s.id,
    translatedText: translations[i] ?? s.text, // fallback to original if still null
    recovered: translations[i] !== null && missingItems.some((m) => m.batchIdx === i),
  }));
}

// ─── Batch translate WITH retry ───────────────────────────────────────────────
async function translateBatchWithRetry({
  batch,
  apiKey,       // the specific key assigned to this batch
  modelName,
  batchIndex,
  rateLimiter,  // belongs to apiKey's pool
  cancelToken,
  onRetry,
  contextLines,
  targetLanguage,
}) {
  let lastErr;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (cancelToken?.cancelled) throw new Error('Cancelled');

    // Acquire RPM slot for this attempt (covers the initial callGemini call)
    await rateLimiter.waitForSlot();
    if (cancelToken?.cancelled) throw new Error('Cancelled');

    try {
      // Pass rateLimiter so callGemini can acquire slots for re-requests too
      return await callGemini(batch, apiKey, modelName, rateLimiter, contextLines, targetLanguage);
    } catch (err) {
      lastErr = err;
      const status = getStatusCode(err);
      const retryable = isRetryable(err);

      // Batch retry failure logged internally

      if (!retryable || attempt === MAX_RETRIES) break;

      let delay = backoffMs(attempt);
      const retryAfter = err?.retryAfter ?? err?.response?.headers?.get?.('retry-after');
      if (retryAfter) {
        const ra = parseInt(retryAfter, 10);
        if (!isNaN(ra)) delay = Math.max(delay, ra * 1000);
      }

      onRetry?.({ batchIndex, attempt: attempt + 1, delayMs: delay, status });
      await new Promise((res) => setTimeout(res, delay));
    }
  }

  // Batch permanently failed — returning original text as fallback
  return batch.map((s) => ({ id: s.id, translatedText: s.text, failed: true }));
}

// ─── Utility: compute optimal batch size for a subtitle set ──────────────────
export function computeOptimalBatchSize(subtitles, maxChars = 3000) {
  if (!subtitles?.length) return 40;
  const totalChars = subtitles.reduce((sum, s) => sum + s.text.length, 0);
  const avgLen = totalChars / subtitles.length;
  return Math.max(10, Math.min(200, Math.floor(maxChars / avgLen)));
}

// ─── Public API ───────────────────────────────────────────────────────────────
/**
 * Translate all subtitles with:
 *   - Translation Memory (deduplication of short phrases)
 *   - Dynamic character-based batching
 *   - Context windowing (last 3 lines from previous batch)
 *   - Multi-key parallelism with round-robin distribution
 *   - Retry with exponential backoff
 *
 * @param {Object[]} subtitles  - Array of { id, text, ... }
 * @param {string[]} apiKeys    - One or more Gemini API keys
 * @param {string}   modelName
 * @param {number}   batchSize  - Max lines per batch (used as a hard cap)
 * @param {number}   concurrency
 * @param {number}   rpm
 * @param {boolean}  enableCache - If true, skip duplicate short phrases
 * @param {number}   maxBatchChars - Target character limit per batch
 * @param {Function} onProgress
 * @param {Object}   cancelToken
 */
export async function translateSubtitles({
  subtitles,
  apiKeys,
  modelName,
  batchSize,
  concurrency,
  rpm,
  enableCache = true,
  maxBatchChars = 3000,
  onProgress,
  cancelToken,
  targetLanguage = 'Myanmar (Burmese)',
}) {
  // ═══════════════════════════════════════════════════════════════════════════
  // Pass 1: Translation Memory — scan for duplicate short phrases
  // ═══════════════════════════════════════════════════════════════════════════
  const CACHE_CHAR_LIMIT = 30;
  const CACHE_MIN_WORDS = 3;
  const memory = new Map();           // text → translated text (or null if pending)
  const cachedIndices = new Set();     // indices of subtitles that are duplicates
  let cacheHits = 0;

  if (enableCache) {
    for (let i = 0; i < subtitles.length; i++) {
      const text = subtitles[i].text;
      const wordCount = text.trim().split(/\s+/).length;
      if (text.length <= CACHE_CHAR_LIMIT && wordCount >= CACHE_MIN_WORDS) {
        if (memory.has(text)) {
          cachedIndices.add(i);
          cacheHits++;
        } else {
          memory.set(text, null); // reserve — will be filled after first translation
        }
      }
    }
  }

  // cacheHits is passed to onProgress for UI display

  // Build the list of items that actually need API calls
  const itemsToTranslate = [];
  for (let i = 0; i < subtitles.length; i++) {
    if (!cachedIndices.has(i)) {
      itemsToTranslate.push({ originalIndex: i, ...subtitles[i] });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Pass 2: Dynamic Batching with Context Windowing
  // ═══════════════════════════════════════════════════════════════════════════
  const batches = [];       // Array<{ items: subtitle[], contextLines: string[] }>
  let currentBatch = [];
  let currentCharCount = 0;

  for (const item of itemsToTranslate) {
    const wouldExceedChars = currentBatch.length > 0 && currentCharCount + item.text.length > maxBatchChars;
    const wouldExceedLines = currentBatch.length >= batchSize;

    if (wouldExceedChars || wouldExceedLines) {
      // Collect context: last 3 original English lines before this batch
      const firstIdx = currentBatch[0].originalIndex;
      const contextLines = [];
      for (let c = Math.max(0, firstIdx - 3); c < firstIdx; c++) {
        contextLines.push(subtitles[c].text);
      }
      batches.push({ items: [...currentBatch], contextLines });
      currentBatch = [];
      currentCharCount = 0;
    }

    currentBatch.push(item);
    currentCharCount += item.text.length;
  }

  // Flush remaining
  if (currentBatch.length > 0) {
    const firstIdx = currentBatch[0].originalIndex;
    const contextLines = [];
    for (let c = Math.max(0, firstIdx - 3); c < firstIdx; c++) {
      contextLines.push(subtitles[c].text);
    }
    batches.push({ items: [...currentBatch], contextLines });
  }



  // ═══════════════════════════════════════════════════════════════════════════
  // Pass 3: Concurrent Execution with Multi-Key Round-Robin
  // ═══════════════════════════════════════════════════════════════════════════
  const pools = apiKeys.map((key) => ({
    key,
    rateLimiter: new RateLimiter(rpm),
    semaphore:   new Semaphore(concurrency),
  }));

  const results = new Array(subtitles.length);
  let completedBatches = 0;
  let failedBatches    = 0;

  // Report initial total now that we know exact batch count
  onProgress?.({ completed: 0, total: batches.length, failedBatches: 0, cacheHits, retryInfo: null });

  const batchPromises = batches.map((batch, batchIndex) =>
    (async () => {
      if (cancelToken?.cancelled) return;

      // Round-robin key assignment
      const pool = pools[batchIndex % pools.length];

      await pool.semaphore.acquire();
      try {
        const translated = await translateBatchWithRetry({
          batch:       batch.items,
          apiKey:      pool.key,
          modelName,
          batchIndex:  batchIndex + 1,
          rateLimiter: pool.rateLimiter,
          cancelToken,
          contextLines: batch.contextLines,
          targetLanguage,
          onRetry: ({ attempt, delayMs, status }) => {
            onProgress?.({
              completed: completedBatches,
              total: batches.length,
              retryInfo: { batchIndex: batchIndex + 1, attempt, delayMs, status },
            });
          },
        });

        if (translated.some((t) => t.failed)) failedBatches++;

        // Place results at their original indices
        for (const t of translated) {
          const origIdx = batch.items.find((item) => item.id === t.id)?.originalIndex;
          if (origIdx !== undefined) {
            results[origIdx] = { ...subtitles[origIdx], text: t.translatedText };

            // Update Translation Memory with the actual translation
            if (enableCache) {
              const origText = subtitles[origIdx].text;
              const wordCount = origText.trim().split(/\s+/).length;
              if (origText.length <= CACHE_CHAR_LIMIT && wordCount >= CACHE_MIN_WORDS) {
                memory.set(origText, t.translatedText);
              }
            }
          }
        }

        completedBatches++;
        onProgress?.({
          completed: completedBatches,
          total: batches.length,
          failedBatches,
          cacheHits,
          retryInfo: null,
        });
      } finally {
        pool.semaphore.release();
      }
    })()
  );

  await Promise.all(batchPromises);

  // ═══════════════════════════════════════════════════════════════════════════
  // Pass 4: Fill in cached entries from Translation Memory
  // ═══════════════════════════════════════════════════════════════════════════
  for (const idx of cachedIndices) {
    const originalText = subtitles[idx].text;
    const cached = memory.get(originalText);
    results[idx] = { ...subtitles[idx], text: cached ?? originalText };
  }

  // Safety: fill any gaps (shouldn't happen, but just in case)
  return subtitles.map((s, i) => results[i] || { ...s });
}
