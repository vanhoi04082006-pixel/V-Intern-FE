export const ANSWER_SAMPLE_RATE = 16000;
export const MAX_ANSWER_SAMPLES = ANSWER_SAMPLE_RATE * 180;

/** Mono PCM is captured locally; only this bounded WAV is sent after Stop. */
export function encodeAnswerWave(chunks: readonly Int16Array[]): Blob {
  const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  if (!length || length > MAX_ANSWER_SAMPLES) throw new Error('Bản thu phải dài hơn 0 và tối đa 180 giây.');
  if (!chunks.some(chunk => chunk.some(value => value !== 0))) throw new Error('Chưa thu được âm thanh. Kiểm tra microphone hoặc nhập câu trả lời.');
  const bytes = new ArrayBuffer(44 + length * 2), view = new DataView(bytes);
  const ascii = (at: number, text: string) => { for (let i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i)); };
  ascii(0, 'RIFF'); view.setUint32(4, 36 + length * 2, true); ascii(8, 'WAVE'); ascii(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, ANSWER_SAMPLE_RATE, true); view.setUint32(28, ANSWER_SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); ascii(36, 'data'); view.setUint32(40, length * 2, true);
  let offset = 44;
  for (const chunk of chunks) for (const sample of chunk) { view.setInt16(offset, sample, true); offset += 2; }
  return new Blob([bytes], { type: 'audio/wav' });
}
