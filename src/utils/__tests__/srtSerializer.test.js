import { describe, it, expect, vi } from 'vitest';
import { serializeSRT, downloadSRT } from '../srtSerializer';

describe('srtSerializer', () => {
  describe('serializeSRT', () => {
    it('should correctly format an array of subtitles to SRT string', () => {
      const subs = [
        { id: 'random-1', startTime: '00:00:01,000', endTime: '00:00:04,000', text: 'Hello' },
        { id: 2, startTime: '00:00:05,000', endTime: '00:00:07,000', text: 'World' }
      ];
      const expected = `1\n00:00:01,000 --> 00:00:04,000\nHello\n\n2\n00:00:05,000 --> 00:00:07,000\nWorld\n`;
      expect(serializeSRT(subs)).toBe(expected);
    });
  });

  describe('downloadSRT', () => {
    it('should trigger browser download', () => {
      const createElementSpy = vi.spyOn(document, 'createElement');
      const appendChildSpy = vi.spyOn(document.body, 'appendChild').mockImplementation(() => {});
      const removeChildSpy = vi.spyOn(document.body, 'removeChild').mockImplementation(() => {});
      
      const mockAnchor = { click: vi.fn() };
      createElementSpy.mockReturnValue(mockAnchor);
      
      const createObjUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
      const revokeObjUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

      downloadSRT('content', 'test.srt');

      expect(createElementSpy).toHaveBeenCalledWith('a');
      expect(mockAnchor.download).toBe('test.srt');
      expect(mockAnchor.href).toBe('blob:test');
      expect(appendChildSpy).toHaveBeenCalledWith(mockAnchor);
      expect(mockAnchor.click).toHaveBeenCalled();
      expect(removeChildSpy).toHaveBeenCalledWith(mockAnchor);
      
      createElementSpy.mockRestore();
      appendChildSpy.mockRestore();
      removeChildSpy.mockRestore();
      createObjUrlSpy.mockRestore();
      revokeObjUrlSpy.mockRestore();
    });
  });
});
