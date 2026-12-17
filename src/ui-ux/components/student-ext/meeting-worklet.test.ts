import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

function processor(rate = 16000) {
  const messages: { type: string; samples?: Int16Array; limit?: boolean }[] = [];
  let Constructor!: new () => { process(inputs: Float32Array[][]): boolean; port: { onmessage: (e: { data: { type: string } }) => void } };
  class Base { port = { postMessage: (m: typeof messages[number]) => messages.push(m), onmessage: vi.fn() }; }
  runInNewContext(readFileSync('public/audio/interview-pcm-v1.js', 'utf8'), {
    AudioWorkletProcessor: Base, sampleRate: rate, Int16Array, Math,
    registerProcessor: (_name: string, ctor: typeof Constructor) => { Constructor = ctor; },
  });
  return { instance: new Constructor(), messages };
}
it('captures clipped finite PCM and flushes the last incomplete batch exactly once', () => {
  const { instance, messages } = processor();
  expect(instance.process([[new Float32Array([-2, -.5, 0, .5, 2, NaN])]])).toBe(true);
  instance.port.onmessage({ data: { type: 'stop' } }); instance.port.onmessage({ data: { type: 'stop' } });
  expect(messages.map(m => m.type)).toEqual(['pcm', 'end']);
  expect(Array.from(messages[0].samples!)).toEqual([-32768, -16384, 0, 16384, 32767, 0]);
  expect(instance.process([[new Float32Array([1])]])).toBe(false);
});
it('refuses a different actual context rate rather than mislabelling WAV samples', () => {
  expect(() => processor(48000)).toThrow(/16000/);
});
it('bounds capture to 180 seconds even if the UI thread does not stop it', () => {
  const { instance, messages } = processor(), frame = new Float32Array(128).fill(.1);
  for (let i = 0; i < 180 * 16000 / 128 + 1; i++) instance.process([[frame]]);
  expect(messages.filter(m => m.type === 'pcm').reduce((n, m) => n + m.samples!.length, 0)).toBe(180 * 16000);
  expect(messages.filter(m => m.type === 'end')).toEqual([{ type: 'end', limit: true }]);
});
