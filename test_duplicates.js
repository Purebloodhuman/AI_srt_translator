/* global process */
import fs from 'fs';
import path from 'path';

// Basic parser to grab just the text lines from an SRT file
function extractTextFromSRT(srtContent) {
  const blocks = srtContent.trim().split(/\r?\n\r?\n/);
  const subtitles = [];

  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    if (lines.length >= 3) {
      // Line 0 is number, Line 1 is timestamp, Line 2+ is text
      const text = lines.slice(2).join('\n').trim();
      subtitles.push(text);
    }
  }
  return subtitles;
}

function analyzeDuplicates(subtitles, maxCharLimit = Infinity) {
  const memory = new Map();
  let cacheHits = 0;

  for (const text of subtitles) {
    // Only cache lines under the character limit
    if (text.length <= maxCharLimit) {
      if (memory.has(text)) {
        cacheHits++;
      } else {
        memory.set(text, true);
      }
    }
  }

  return {
    total: subtitles.length,
    uniqueCached: memory.size,
    cacheHits: cacheHits
  };
}

function runAnalysis(folderPath) {
  if (!fs.existsSync(folderPath)) {
    console.error(`Folder not found: ${folderPath}`);
    console.log(`Please create the folder and put some .srt files in it.`);
    return;
  }

  const files = fs.readdirSync(folderPath).filter(f => f.endsWith('.srt'));
  
  if (files.length === 0) {
    console.log(`No .srt files found in ${folderPath}`);
    return;
  }

  console.log(`\n=== SRT Duplication Analysis ===\n`);

  let totalRpmSavedAll = 0;
  let totalRpmSavedShort = 0;
  let totalSubtitles = 0;
  let totalCacheHitsAll = 0;
  let totalCacheHitsShort = 0;

  for (const file of files) {
    const filePath = path.join(folderPath, file);
    const content = fs.readFileSync(filePath, 'utf-8');
    const subtitles = extractTextFromSRT(content);
    
    // Test 1: Cache EVERYTHING
    const statsAll = analyzeDuplicates(subtitles);
    
    // Test 2: Cache only short phrases (<30 chars)
    const statsShort = analyzeDuplicates(subtitles, 30);

    const batchSize = 40;
    const fileRpmAll = statsAll.cacheHits / batchSize;
    const fileRpmShort = statsShort.cacheHits / batchSize;

    totalRpmSavedAll += fileRpmAll;
    totalRpmSavedShort += fileRpmShort;
    totalSubtitles += subtitles.length;
    totalCacheHitsAll += statsAll.cacheHits;
    totalCacheHitsShort += statsShort.cacheHits;

    console.log(`📄 ${file}`);
    console.log(`   Total subtitles : ${subtitles.length}`);
    console.log(`   Duplicates (All): ${statsAll.cacheHits} exact matches (${((statsAll.cacheHits/subtitles.length)*100).toFixed(1)}%) -> Saves ~${fileRpmAll.toFixed(1)} RPM slots`);
    console.log(`   Duplicates (<30c): ${statsShort.cacheHits} exact matches (${((statsShort.cacheHits/subtitles.length)*100).toFixed(1)}%) -> Saves ~${fileRpmShort.toFixed(1)} RPM slots`);
    console.log(`--------------------------------------------------`);
  }

  // Print Overall Averages
  console.log(`\n=== OVERALL SUMMARY (${files.length} FILES) ===`);
  console.log(`Total Subtitles Analyzed : ${totalSubtitles}`);
  console.log(`Average Duplicate % (All): ${((totalCacheHitsAll / totalSubtitles) * 100).toFixed(1)}%`);
  console.log(`Average Duplicate % (<30): ${((totalCacheHitsShort / totalSubtitles) * 100).toFixed(1)}%`);
  console.log(`\nAverage RPM Saved per File (All): ${(totalRpmSavedAll / files.length).toFixed(1)} slots`);
  console.log(`Average RPM Saved per File (<30): ${(totalRpmSavedShort / files.length).toFixed(1)} slots\n`);
}

// Get folder from command line arguments, default to 'test_srts'
const targetFolder = process.argv[2] || 'test_srts';
runAnalysis(path.join(process.cwd(), targetFolder));
