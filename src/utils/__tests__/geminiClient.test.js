import { describe, it, expect } from 'vitest';
import { computeOptimalBatchSize } from '../geminiClient';

describe('geminiClient', () => {
  describe('computeOptimalBatchSize', () => {
    it('should return 40 if no subtitles are provided', () => {
      expect(computeOptimalBatchSize(null)).toBe(40);
      expect(computeOptimalBatchSize([])).toBe(40);
    });

    it('should compute batch size based on average characters', () => {
      const subs = [
        { text: 'A' }, 
        { text: 'B' }, 
        { text: 'C' }  
      ];
      // total chars: 3, length: 3 -> avgLen = 1.
      // Math.floor(3000 / 1) = 3000 -> clamped to 200.
      expect(computeOptimalBatchSize(subs)).toBe(200);
    });

    it('should clamp to minimum of 10', () => {
      const subs = [{ text: 'A'.repeat(500) }, { text: 'B'.repeat(500) }];
      // total chars: 1000, length: 2 -> avgLen = 500
      // Math.floor(3000 / 500) = 6 -> clamped to 10.
      expect(computeOptimalBatchSize(subs)).toBe(10);
    });

    it('should use custom maxChars', () => {
      const subs = [
        { text: 'Hello world' },
        { text: 'This is a test' }
      ];
      // total chars = 11 + 14 = 25. len = 2. avg = 12.5.
      // floor(150 / 12.5) = floor(12) = 12.
      expect(computeOptimalBatchSize(subs, 150)).toBe(12);
    });
  });
});
