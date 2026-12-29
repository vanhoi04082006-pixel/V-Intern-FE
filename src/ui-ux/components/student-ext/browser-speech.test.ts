import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BrowserSpeech, type BrowserRecognition, type RecognitionResult, type SpeechEvents, type SpeechEnvironment } from './browser-speech';
class FakeRecognition implements BrowserRecognition {
  static current: FakeRecognition;
  constructor() { FakeRecognition.current = this; }
  lang = ''; continuous = false; interimResults = false; maxAlternatives = 0;
  onstart: BrowserRecognition['onstart'] = null; onresult: BrowserRecognition['onresult'] = null;
  onerror: BrowserRecognition['onerror'] = null; onend: BrowserRecognition['onend'] = null;
  start = vi.fn(() => this.onstart?.()); stop = vi.fn(() => this.onend?.()); abort = vi.fn();
}
function fixture(voices = [{ voiceURI: 'local-vi', name: 'Vietnamese', lang: 'vi-VN', localService: true }] as SpeechSynthesisVoice[]) {
  const events = Object.fromEntries(['phase', 'interim', 'transcript', 'error'].map(name => [name, vi.fn()])) as unknown as SpeechEvents;
  const speak = vi.fn(), cancel = vi.fn(), getVoices = vi.fn(() => voices);
  const utterances: SpeechSynthesisUtterance[] = [];
  const environment: SpeechEnvironment = { secure: true, recognition: FakeRecognition,
    synthesis: { speak, cancel, getVoices } as unknown as SpeechSynthesis,
    utterance: text => { const utterance = { text, onstart: null, onend: null, onerror: null } as SpeechSynthesisUtterance; utterances.push(utterance); return utterance; } };
  return { engine: new BrowserSpeech(environment, events), events, speak, cancel, utterances, environment };
}
const result = (text: string, isFinal = true): RecognitionResult => ({ isFinal, 0: { transcript: text } });
beforeEach(() => vi.useFakeTimers()); afterEach(() => vi.useRealTimers());

it('finalizes a second turn even if the engine repeats interim text until stop', () => {
  const f = fixture();
  f.engine.record(true, 'vi-VN', true);
  FakeRecognition.current.onresult?.({ results: [result('Câu một')] });
  vi.advanceTimersByTime(2800);
  f.engine.record(true, 'vi-VN', true);
  const pending = { results: [result('Câu hai', false)] };
  FakeRecognition.current.onresult?.(pending);
  vi.advanceTimersByTime(4000);
  FakeRecognition.current.onresult?.(pending);
  FakeRecognition.current.stop.mockImplementation(() => {
    FakeRecognition.current.onresult?.({ results: [result('Câu hai')] });
    FakeRecognition.current.onend?.();
  });
  vi.advanceTimersByTime(1000);
  expect(FakeRecognition.current.stop).toHaveBeenCalledOnce();
  expect(f.events.transcript).toHaveBeenNthCalledWith(2, 'Câu hai');
});

it.each([false, true])('falls back without submitting when no final result arrives (interim: %s)', interim => {
  const f = fixture();
  f.engine.record(true, 'vi-VN', true);
  if (interim) FakeRecognition.current.onresult?.({ results: [result('Chữ tạm', false)] });
  vi.advanceTimersByTime(interim ? 5000 : 12000);
  expect(f.events.phase).toHaveBeenLastCalledWith('idle');
  expect(f.events.error).toHaveBeenCalledOnce();
  expect(f.events.transcript).not.toHaveBeenCalled();
});

it('automatically finalizes a turn after silence and waits if interim words are still arriving', () => {
  const f = fixture(); f.engine.record(true, 'vi-VN', true);
  FakeRecognition.current.onresult?.({ results: [result('Một'), result('hai', false)] });
  vi.advanceTimersByTime(3000);
  expect(FakeRecognition.current.stop).not.toHaveBeenCalled();
  FakeRecognition.current.onresult?.({ results: [result('Một hai')] });
  vi.advanceTimersByTime(2800);
  expect(FakeRecognition.current.stop).toHaveBeenCalledOnce();
  expect(f.events.transcript).toHaveBeenCalledExactlyOnceWith('Một hai');
});

it('does not enable a device or speak until explicitly requested and requires browser-service consent', () => {
  const f = fixture(); expect(f.speak).not.toHaveBeenCalled();
  f.engine.record(false); expect(f.events.error).toHaveBeenCalledWith(expect.stringContaining('xác nhận')); expect(f.events.transcript).not.toHaveBeenCalled();
  f.engine.dispose(); expect(vi.getTimerCount()).toBe(0);
});
it('reads exactly the supplied question with a local Vietnamese voice and never falls back to a remote voice silently', () => {
  const f = fixture(); f.engine.listen('Câu hỏi SQL'); expect(f.speak).toHaveBeenCalledOnce();
  expect(f.utterances[0]).toMatchObject({ text: 'Câu hỏi SQL', lang: 'vi-VN', voice: { voiceURI: 'local-vi' } });
  f.engine.listen('duplicate'); expect(f.speak).toHaveBeenCalledOnce();
  f.engine.dispose(); expect(f.cancel).toHaveBeenCalledOnce(); expect(vi.getTimerCount()).toBe(0);
  const remote = fixture([{ voiceURI: 'remote', name: 'Remote', lang: 'vi-VN', localService: false }] as SpeechSynthesisVoice[]);
  remote.engine.listen('private'); expect(remote.speak).not.toHaveBeenCalled();
  remote.engine.listen('question', '', true); expect(remote.speak).toHaveBeenCalledOnce(); remote.engine.dispose();
});
it('uses live interim captions but delivers final text once, only after recognition finishes', () => {
  const f = fixture(); f.engine.record(true, 'en-US'); expect(FakeRecognition.current).toMatchObject({ lang: 'en-US', continuous: true, interimResults: true });
  FakeRecognition.current.onresult?.({ results: [result('I use', false)] }); expect(f.events.interim).toHaveBeenLastCalledWith('I use'); expect(f.events.transcript).not.toHaveBeenCalled();
  FakeRecognition.current.onresult?.({ results: [result('I use transactions.'), result('and tests', false)] });
  f.engine.finish(); f.engine.finish(); expect(FakeRecognition.current.stop).toHaveBeenCalledOnce();
  expect(f.events.transcript).toHaveBeenCalledExactlyOnceWith('I use transactions.'); expect(vi.getTimerCount()).toBe(0);
});
it('recomputes cumulative final results without appending duplicates for repeated result events', () => {
  const f = fixture(); f.engine.record(true);
  const results = [result('Một.'), result('Hai.')]; FakeRecognition.current.onresult?.({ results }); FakeRecognition.current.onresult?.({ results });
  f.engine.finish(); expect(f.events.transcript).toHaveBeenCalledExactlyOnceWith('Một. Hai.');
});
it('ignores a saved late callback after cancellation or a question change', () => {
  const f = fixture(); f.engine.record(true); const late = FakeRecognition.current.onresult!, ended = FakeRecognition.current.onend!;
  f.engine.cancel(); late({ results: [result('stale private answer')] }); ended();
  expect(f.events.transcript).not.toHaveBeenCalled(); expect(FakeRecognition.current.abort).toHaveBeenCalledOnce();
});
it('bounds recognition length and duration without silently truncating or submitting an answer', () => {
  const f = fixture(); f.engine.record(true); FakeRecognition.current.onresult?.({ results: [result('x'.repeat(5001))] });
  expect(f.events.error).toHaveBeenCalledWith(expect.stringContaining('5.000')); expect(f.events.transcript).not.toHaveBeenCalled();
  f.engine.record(true); FakeRecognition.current.onresult?.({ results: [result('Final answer')] });
  vi.advanceTimersByTime(180000); expect(FakeRecognition.current.stop).toHaveBeenCalledOnce(); expect(f.events.transcript).toHaveBeenCalledExactlyOnceWith('Final answer');
});
it.each(['not-allowed', 'network', 'no-speech', 'audio-capture', 'language-not-supported'])('exposes %s as a recoverable device state', error => {
  const f = fixture(); f.engine.record(true); FakeRecognition.current.onerror?.({ error });
  expect(f.events.error).toHaveBeenCalledOnce(); expect(f.events.transcript).not.toHaveBeenCalled(); expect(f.events.phase).toHaveBeenLastCalledWith('idle'); expect(vi.getTimerCount()).toBe(0);
});
it('keeps recognized final text as a draft when the browser service disconnects', () => {
  const f = fixture(); f.engine.record(true); FakeRecognition.current.onresult?.({ results: [result('Known final words')] });
  FakeRecognition.current.onerror?.({ error: 'network' }); expect(f.events.transcript).toHaveBeenCalledExactlyOnceWith('Known final words'); expect(f.events.error).toHaveBeenCalledOnce();
});
it('ends a stalled stop once and cancels a pending permission attempt within its budget', () => {
  const f = fixture(); f.engine.record(true); FakeRecognition.current.stop.mockImplementation(() => {});
  FakeRecognition.current.onresult?.({ results: [result('Safe draft')] }); f.engine.finish(); vi.advanceTimersByTime(3000);
  expect(f.events.transcript).toHaveBeenCalledExactlyOnceWith('Safe draft');
  class Pending extends FakeRecognition { start = vi.fn(); }
  const pending = new BrowserSpeech({ ...f.environment, recognition: Pending }, f.events); pending.record(true); vi.advanceTimersByTime(15000);
  expect(FakeRecognition.current.abort).toHaveBeenCalledOnce(); expect(f.events.error).toHaveBeenCalledWith(expect.stringContaining('Chưa khởi động')); pending.dispose();
});
it('fails clearly for missing browser capabilities and clears speech callbacks and timers on disposal', () => {
  const f = fixture(); const unavailable = new BrowserSpeech({ secure: true }, f.events);
  unavailable.record(true); unavailable.listen('Question'); expect(f.events.error).toHaveBeenCalledTimes(2);
  f.engine.listen('Question'); const end = f.utterances[0].onend!; f.engine.dispose(); end.call(f.utterances[0], {} as SpeechSynthesisEvent);
  expect(vi.getTimerCount()).toBe(0); expect(f.utterances[0].onend).toBeNull();
});
