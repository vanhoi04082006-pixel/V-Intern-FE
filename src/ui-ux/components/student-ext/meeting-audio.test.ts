import { describe, expect, it } from 'vitest';
import { encodeAnswerWave, MAX_ANSWER_SAMPLES } from './meeting-audio';

describe('bounded microphone audio', () => {
  it('writes real PCM16 mono 16kHz WAV with exact sample bytes and duration', async () => {
    const blob = encodeAnswerWave([new Int16Array([0, -32768]), new Int16Array([32767, 42])]);
    const bytes = await blob.arrayBuffer(), view = new DataView(bytes);
    expect(blob.type).toBe('audio/wav'); expect(blob.size).toBe(52);
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('RIFF'); expect(view.getUint32(4, true)).toBe(44);
    expect(view.getUint32(24, true)).toBe(16000); expect(view.getUint16(22, true)).toBe(1); expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(8); expect(view.getInt16(46, true)).toBe(-32768); expect(view.getInt16(48, true)).toBe(32767);
  });
  it('rejects empty/silent recordings instead of sending them as a candidate answer', () => {
    expect(() => encodeAnswerWave([])).toThrow(); expect(() => encodeAnswerWave([new Int16Array(100)])).toThrow();
  });
  it('keeps the full 180s boundary and rejects any excess without truncating an answer silently', () => {
    const data = new Int16Array(MAX_ANSWER_SAMPLES); data[0] = 1;
    expect(encodeAnswerWave([data]).size).toBe(44 + 180 * 16000 * 2);
    expect(() => encodeAnswerWave([data, new Int16Array([1])])).toThrow();
  });
});
