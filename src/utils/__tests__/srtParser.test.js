import { describe, it, expect } from 'vitest';
import { parseSRT, timeToMs, msToTime, shiftTimestamp } from '../srtParser';

describe('srtParser', () => {
  describe('parseSRT', () => {
    it('should correctly parse a standard SRT string', () => {
      const srt = `1\n00:00:01,000 --> 00:00:04,500\nHello World!\nThis is a test.\n\n2\n00:00:05,000 --> 00:00:07,000\nSecond subtitle`;
      const result = parseSRT(srt);
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: 1,
        startTime: '00:00:01,000',
        endTime: '00:00:04,500',
        text: 'Hello World!\nThis is a test.'
      });
      expect(result[1]).toEqual({
        id: 2,
        startTime: '00:00:05,000',
        endTime: '00:00:07,000',
        text: 'Second subtitle'
      });
    });

    it('should handle carriage returns and extra whitespace', () => {
      const srt = `1\r\n00:00:01,000 --> 00:00:04,500\r\nHello World!\r\n\r\n\r\n`;
      const result = parseSRT(srt);
      expect(result).toHaveLength(1);
      expect(result[0].text).toBe('Hello World!');
    });

    it('should skip malformed blocks', () => {
      const srt = `1\n00:00:01,000 --> 00:00:04,500\nValid block\n\nInvalid block without number and timecode\n\n2\n00:00:05,000 --> 00:00:07,000\nSecond valid`;
      const result = parseSRT(srt);
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe(1);
      expect(result[1].id).toBe(2);
      expect(result[1].text).toBe('Second valid');
    });
  });

  describe('timeToMs', () => {
    it('should convert SRT time string to milliseconds', () => {
      expect(timeToMs('00:00:01,000')).toBe(1000);
      expect(timeToMs('00:01:00,500')).toBe(60500);
      expect(timeToMs('01:00:00,000')).toBe(3600000);
      expect(timeToMs('00:00:00,005')).toBe(5);
    });
  });

  describe('msToTime', () => {
    it('should convert milliseconds to SRT time string', () => {
      expect(msToTime(1000)).toBe('00:00:01,000');
      expect(msToTime(60500)).toBe('00:01:00,500');
      expect(msToTime(3600000)).toBe('01:00:00,000');
      expect(msToTime(5)).toBe('00:00:00,005');
    });

    it('should handle 0 and negative values by clamping to 0', () => {
      expect(msToTime(0)).toBe('00:00:00,000');
      expect(msToTime(-1000)).toBe('00:00:00,000');
    });
  });

  describe('shiftTimestamp', () => {
    it('should correctly add offsetMs', () => {
      const sub = { startTime: '00:00:01,000', endTime: '00:00:02,000' };
      const shifted = shiftTimestamp(sub, 500);
      expect(shifted.startTime).toBe('00:00:01,500');
      expect(shifted.endTime).toBe('00:00:02,500');
    });

    it('should correctly subtract offsetMs', () => {
      const sub = { startTime: '00:00:01,500', endTime: '00:00:02,500' };
      const shifted = shiftTimestamp(sub, -500);
      expect(shifted.startTime).toBe('00:00:01,000');
      expect(shifted.endTime).toBe('00:00:02,000');
    });

    it('should not go below zero', () => {
      const sub = { startTime: '00:00:00,500', endTime: '00:00:01,000' };
      const shifted = shiftTimestamp(sub, -1000);
      expect(shifted.startTime).toBe('00:00:00,000');
      expect(shifted.endTime).toBe('00:00:00,000');
    });
  });
});
