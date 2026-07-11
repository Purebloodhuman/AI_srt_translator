import { describe, it, expect } from 'vitest';
import {
  removeSongSymbols,
  removeBrackets,
  removeItalicTags,
  cleanText,
  cleanSubtitles
} from '../textCleaner';

describe('textCleaner', () => {
  describe('removeSongSymbols', () => {
    it('should remove lines containing only song symbols', () => {
      const text = `♪ ♪\nHello\n♪~`;
      expect(removeSongSymbols(text)).toBe('Hello');
    });

    it('should remove symbols inline but keep text', () => {
      const text = `♪ Hello World ♪`;
      expect(removeSongSymbols(text)).toBe('Hello World');
    });
  });

  describe('removeBrackets', () => {
    it('should remove content inside square, round, and curly brackets', () => {
      const text = `[Sighs] Hello (softly) world {music}`;
      expect(removeBrackets(text)).toBe('Hello world');
    });

    it('should clean up double spaces', () => {
      const text = `Start [middle] end`;
      expect(removeBrackets(text)).toBe('Start end');
    });
  });

  describe('removeItalicTags', () => {
    it('should remove <i> and </i> tags', () => {
      const text = `<i>Hello</i> <b>world</b> <I>test</I>`;
      expect(removeItalicTags(text)).toBe('Hello <b>world</b> test');
    });
  });

  describe('cleanText', () => {
    it('should apply all selected options', () => {
      const text = `♪ <i>[Sighs] Hello</i> ♪`;
      const options = { removeSongSymbols: true, removeBrackets: true, removeItalicTags: true };
      expect(cleanText(text, options)).toBe('Hello');
    });

    it('should only apply true options', () => {
      const text = `<i>[Sighs] Hello</i>`;
      const options = { removeSongSymbols: false, removeBrackets: false, removeItalicTags: true };
      expect(cleanText(text, options)).toBe('[Sighs] Hello');
    });
  });

  describe('cleanSubtitles', () => {
    it('should clean an array of subtitles without mutating original', () => {
      const subs = [{ id: 1, text: `♪ Hello ♪` }];
      const options = { removeSongSymbols: true };
      const result = cleanSubtitles(subs, options);
      expect(result[0].text).toBe('Hello');
      expect(subs[0].text).toBe(`♪ Hello ♪`); // No mutation
    });

    it('should replace completely empty text with a space to prevent API skipping', () => {
      const subs = [{ id: 1, text: `[Music]` }];
      const options = { removeBrackets: true };
      const result = cleanSubtitles(subs, options);
      expect(result[0].text).toBe(' ');
    });
  });
});
