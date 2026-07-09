import fs from 'fs';
import path from 'path';
/* global process */
import { GoogleGenAI } from '@google/genai';

// ==========================================
// SHARED UTILS (RateLimiter, Semaphore)
// ==========================================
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

const encodeNL = (t) => t.replace(/\n/g, '[NL]');
const decodeNL = (t) => t.replace(/\[NL\]/g, '\n');

function parseJsonResponse(raw) {
  if (!raw) return {};
  let text = String(raw).trim();
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try { return JSON.parse(text); } catch { /* ignore */ }
  const match = text.match(/\{[\s\S]*\}/);
  if (match) {
    try { return JSON.parse(match[0]); } catch { /* ignore */ }
    try { return JSON.parse(match[0].replace(/,?\s*$/, '') + '"}'); } catch { /* ignore */ }
  }
  return {};
}

// Extract full blocks so we can reconstruct the SRT file later
function extractBlocksFromSRT(srtContent) {
  const blocks = srtContent.trim().split(/\r?\n\r?\n/);
  const subtitles = [];
  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    if (lines.length >= 3) {
      subtitles.push({
        num: lines[0],
        timestamp: lines[1],
        text: lines.slice(2).join('\n').trim()
      });
    }
  }
  return subtitles;
}

function serializeToSRT(subtitles) {
  return subtitles.map(s => `${s.num}\n${s.timestamp}\n${s.translatedText}`).join('\n\n') + '\n';
}

// ==========================================
// CORE API CALLER
// ==========================================
async function callGemini(items, apiKey, contextLines = []) {
  const ai = new GoogleGenAI({ apiKey });
  const SYSTEM_INSTRUCTION = `You are a professional subtitle translator translating to Myanmar.
Return ONLY a valid JSON object starting with { and ending with }.
Keys are subtitle numbers. Values are translated strings. Escape quotes.`;

  let prompt = ``;
  if (contextLines.length > 0) {
    prompt += `STORY CONTEXT (Preceding dialogue, do NOT translate):\n`;
    prompt += contextLines.map((text, i) => `C${i+1}. ${encodeNL(text)}`).join('\n') + `\n\n`;
  }
  prompt += `NOW TRANSLATE THESE TO MYANMAR:\n`;
  prompt += items.map((item) => `${item.batchIndex}. ${encodeNL(item.text)}`).join('\n');

  // Robust retry loop for 429 Rate Limits and 500s
  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
        config: { systemInstruction: SYSTEM_INSTRUCTION, temperature: 0.3 }
      });
      return parseJsonResponse(response.text);
    } catch(err) {
      if (attempt === 10) throw err;
      
      let delay = 2000 * attempt; // Default backoff
      
      if (err.status === 429 || (err.message && err.message.includes('429'))) {
        delay = 60000; // Default to 60s if we can't parse it
        const match = err.message.match(/retry in ([\d.]+)s/i);
        if (match) {
          delay = Math.ceil(parseFloat(match[1]) * 1000) + 1000; // Add 1s buffer
        }
        process.stdout.write(`\n   [429 Quota Exceeded] Sleeping ${(delay/1000).toFixed(1)}s... `);
      }
      
      await new Promise(r => setTimeout(r, delay));
    }
  }
}

// ==========================================
// ENGINE 1: CURRENT (Strict 40 lines)
// ==========================================
async function runCurrentEngine(subtitles, apiKey, concurrency, rpm) {
  console.log(`\n[Engine 1] Starting Current Engine (40/batch, no context, no cache)...`);
  const startTime = Date.now();
  const rateLimiter = new RateLimiter(rpm);
  const semaphore = new Semaphore(concurrency);
  
  // Create batches of exactly 40
  const batches = [];
  for (let i = 0; i < subtitles.length; i += 40) {
    batches.push(subtitles.slice(i, i + 40).map((s, idx) => ({ 
      originalIndex: i + idx, 
      batchIndex: idx + 1, 
      text: s.text 
    })));
  }

  const results = [...subtitles];
  let completed = 0;

  const promises = batches.map(async (batch) => {
    await semaphore.acquire();
    await rateLimiter.waitForSlot();
    try {
      const json = await callGemini(batch, apiKey);
      for (const item of batch) {
        const trans = json[String(item.batchIndex)];
        results[item.originalIndex].translatedText = trans ? decodeNL(trans) : item.text;
      }
      completed++;
      process.stdout.write(`\r[Engine 1] Progress: ${completed}/${batches.length} batches `);
    } finally {
      semaphore.release();
    }
  });

  await Promise.all(promises);
  const duration = (Date.now() - startTime) / 1000;
  console.log(`\n[Engine 1] Finished in ${duration.toFixed(1)}s!`);
  return { duration, totalRequests: batches.length, results };
}

// ==========================================
// ENGINE 2: PROPOSED (Dynamic 1500 chars + Cache + Context)
// ==========================================
async function runProposedEngine(subtitles, apiKey, concurrency, rpm) {
  console.log(`\n[Engine 2] Starting Proposed Engine (Dynamic size + Cache + Context)...`);
  const startTime = Date.now();
  const rateLimiter = new RateLimiter(rpm);
  const semaphore = new Semaphore(concurrency);

  const memory = new Map(); // Store translations for short strings
  let cacheHits = 0;
  const itemsToTranslate = [];

  // Pass 1: Deduplication
  for (let i = 0; i < subtitles.length; i++) {
    const text = subtitles[i].text;
    if (text.length <= 30 && memory.has(text)) {
      cacheHits++;
    } else {
      itemsToTranslate.push({ originalIndex: i, text });
      if (text.length <= 30) memory.set(text, null); // Reserve slot in dictionary
    }
  }

  // Pass 2: Build Dynamic Batches (max ~1500 chars) & attach Context
  const batches = [];
  let currentBatch = [];
  let currentCharCount = 0;

  for (let i = 0; i < itemsToTranslate.length; i++) {
    const item = itemsToTranslate[i];
    if (currentBatch.length > 0 && currentCharCount + item.text.length > 3000) {
      // Get context (last 3 original English lines before this batch starts)
      const firstOriginalIdx = currentBatch[0].originalIndex;
      const contextLines = subtitles.slice(Math.max(0, firstOriginalIdx - 3), firstOriginalIdx).map(s => s.text);
      batches.push({ items: currentBatch, contextLines });
      currentBatch = [];
      currentCharCount = 0;
    }
    // 1-based index local to this batch (for JSON keys)
    currentBatch.push({ ...item, batchIndex: currentBatch.length + 1 });
    currentCharCount += item.text.length;
  }
  if (currentBatch.length > 0) {
    const firstOriginalIdx = currentBatch[0].originalIndex;
    const contextLines = subtitles.slice(Math.max(0, firstOriginalIdx - 3), firstOriginalIdx).map(s => s.text);
    batches.push({ items: currentBatch, contextLines });
  }

  const results = [...subtitles];
  let completed = 0;

  // Pass 3: Process batches concurrently
  const promises = batches.map(async (batch) => {
    await semaphore.acquire();
    await rateLimiter.waitForSlot();
    try {
      const json = await callGemini(batch.items, apiKey, batch.contextLines);
      
      for (const item of batch.items) {
        const trans = json[String(item.batchIndex)];
        const finalTrans = trans ? decodeNL(trans) : item.text;
        results[item.originalIndex].translatedText = finalTrans;
        
        // Save to global dictionary if it was a short string
        if (item.text.length <= 30) {
          memory.set(item.text, finalTrans);
        }
      }
      completed++;
      process.stdout.write(`\r[Engine 2] Progress: ${completed}/${batches.length} batches `);
    } finally {
      semaphore.release();
    }
  });

  await Promise.all(promises);

  // Pass 4: Apply dictionary to cached items
  for (let i = 0; i < subtitles.length; i++) {
    const text = subtitles[i].text;
    if (text.length <= 30 && results[i].translatedText === undefined) {
      results[i].translatedText = memory.get(text) || text;
    }
  }

  const duration = (Date.now() - startTime) / 1000;
  console.log(`\n[Engine 2] Finished in ${duration.toFixed(1)}s!`);
  return { duration, totalRequests: batches.length, cacheHits, results };
}

// ==========================================
// MAIN RUNNER (Parallel Race)
// ==========================================
async function main() {
  const [,, srtPath, key1, key2] = process.argv;
  if (!srtPath || !key1 || !key2) {
    console.log("Usage: node test_engine.js <path_to_srt> <API_KEY_1> <API_KEY_2>");
    process.exit(1);
  }

  const content = fs.readFileSync(srtPath, 'utf-8');
  const subtitles = extractBlocksFromSRT(content);
  
  console.log(`\n🏁 === PARALLEL ENGINE RACE === 🏁`);
  console.log(`File: ${path.basename(srtPath)}`);
  console.log(`Total Subtitles: ${subtitles.length}`);
  console.log(`Settings: 15 RPM, 5 Concurrency\n`);

  const concurrency = 5;
  const rpm = 15;

  // Fire both engines at the exact same time
  const [currentStats, proposedStats] = await Promise.all([
    runCurrentEngine([...subtitles], key1, concurrency, rpm),
    runProposedEngine([...subtitles], key2, concurrency, rpm)
  ]);

  // Save the output files
  const outputDir = path.join(process.cwd(), 'test_results');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  const baseName = path.basename(srtPath, '.srt');
  const outCurrent = path.join(outputDir, `${baseName}_current.srt`);
  const outProposed = path.join(outputDir, `${baseName}_proposed.srt`);
  fs.writeFileSync(outCurrent, serializeToSRT(currentStats.results));
  fs.writeFileSync(outProposed, serializeToSRT(proposedStats.results));

  console.log(`\n🏆 === RACE RESULTS === 🏆`);
  console.log(`--------------------------------------------------`);
  console.log(`CURRENT ENGINE (Strict 40, no cache):`);
  console.log(`Time taken   : ${currentStats.duration.toFixed(1)} seconds`);
  console.log(`API Requests : ${currentStats.totalRequests}`);
  console.log(`Output saved : ${path.basename(outCurrent)}`);
  
  console.log(`--------------------------------------------------`);
  console.log(`PROPOSED ENGINE (Dynamic 1500c, Cache, Context):`);
  console.log(`Time taken   : ${proposedStats.duration.toFixed(1)} seconds`);
  console.log(`API Requests : ${proposedStats.totalRequests}`);
  console.log(`Cache Hits   : ${proposedStats.cacheHits} phrases skipped`);
  console.log(`Output saved : ${path.basename(outProposed)}`);

  console.log(`--------------------------------------------------`);
  const timeSaved = currentStats.duration - proposedStats.duration;
  if (timeSaved > 0) {
    console.log(`WINNER: Proposed Engine was ${timeSaved.toFixed(1)}s faster!`);
  } else {
    console.log(`WINNER: Current Engine was ${Math.abs(timeSaved).toFixed(1)}s faster!`);
  }
}

main();
