import { ANSWER_SAMPLE_RATE, encodeAnswerWave, MAX_ANSWER_SAMPLES } from './meeting-audio';

export interface AnswerCapture { stop(): Promise<Blob>; cancel(): void }
interface CaptureOptions {
  signal: AbortSignal;
  onSamples(samples: number): void;
  onLimit(): void;
  onError(error: Error): void;
}
const cancelled = () => new DOMException('Đã hủy bản thu.', 'AbortError');

/** Called only from an explicit user gesture. Permission can resolve after abort. */
export async function startAnswerCapture(options: CaptureOptions): Promise<AnswerCapture> {
  if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia || !globalThis.AudioContext || !globalThis.AudioWorkletNode) {
    throw new Error('Thu âm cần HTTPS và trình duyệt hỗ trợ AudioWorklet. Bạn vẫn có thể nhập câu trả lời.');
  }
  options.signal.throwIfAborted();
  const context = new AudioContext({ sampleRate: ANSWER_SAMPLE_RATE });
  let stream: MediaStream | null = null, node: AudioWorkletNode | null = null;
  let source: MediaStreamAudioSourceNode | null = null, mute: GainNode | null = null;
  let chunks: Int16Array[] = [], total = 0, failure: Error | null = null, cleaned = false;
  let finished = false, stopPromise: Promise<Blob> | null = null;
  let resolveFlush!: () => void;
  const flushed = new Promise<void>(resolve => { resolveFlush = resolve; });
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true; options.signal.removeEventListener('abort', abort);
    stream?.getTracks().forEach(track => { track.removeEventListener('ended', ended); track.stop(); });
    source?.disconnect(); node?.disconnect(); mute?.disconnect();
    if (node) { node.port.onmessage = null; node.onprocessorerror = null; node.port.close(); }
    void context.close().catch(() => {});
  };
  const abort = () => { failure = cancelled(); chunks = []; cleanup(); resolveFlush(); };
  const fail = (error: Error) => { failure = error; chunks = []; cleanup(); resolveFlush(); options.onError(error); };
  const ended = () => fail(new Error('Microphone đã ngắt kết nối. Hãy thu lại hoặc nhập câu trả lời.'));
  options.signal.addEventListener('abort', abort, { once: true });
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }, video: false });
    if (options.signal.aborted) { stream.getTracks().forEach(track => track.stop()); throw cancelled(); }
    if (context.sampleRate !== ANSWER_SAMPLE_RATE || !context.audioWorklet) throw new Error('Trình duyệt chưa hỗ trợ thu âm 16 kHz. Hãy nhập câu trả lời.');
    await context.audioWorklet.addModule('/audio/interview-pcm-v1.js');
    options.signal.throwIfAborted();
    node = new AudioWorkletNode(context, 'interview-pcm-v1', { channelCount: 1, channelCountMode: 'explicit' });
    node.onprocessorerror = () => fail(new Error('Bộ thu âm gặp lỗi. Hãy thu lại hoặc nhập câu trả lời.'));
    node.port.onmessage = event => {
      if (failure || finished) return;
      const data: unknown = event.data;
      if (!data || typeof data !== 'object' || !('type' in data)) return;
      if (data.type === 'pcm' && 'samples' in data) {
        const samples = data.samples;
        if (!(samples instanceof Int16Array) || !samples.length || samples.length > 1024 || total + samples.length > MAX_ANSWER_SAMPLES) {
          fail(new Error('Bản thu vượt giới hạn an toàn. Hãy thu lại.')); return;
        }
        chunks.push(samples); total += samples.length; options.onSamples(total);
      } else if (data.type === 'end') {
        finished = true; resolveFlush();
        if ('limit' in data && data.limit === true) options.onLimit();
      }
    };
    stream.getTracks().forEach(track => track.addEventListener('ended', ended, { once: true }));
    source = context.createMediaStreamSource(stream); mute = context.createGain(); mute.gain.value = 0;
    source.connect(node); node.connect(mute); mute.connect(context.destination);
    await context.resume(); options.signal.throwIfAborted();
    if (context.state !== 'running') throw new Error('Trình duyệt chưa cho phép thu âm. Hãy thử lại bằng nút Thu âm.');
    const stop = () => {
      if (stopPromise) return stopPromise;
      stopPromise = (async () => {
        let timeout: ReturnType<typeof setTimeout> | undefined;
        try {
          if (failure) throw failure;
          if (!finished) node?.port.postMessage({ type: 'stop' });
          await Promise.race([flushed, new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error('Không nhận đủ bản thu. Hãy thu lại.')), 1500); })]);
          if (failure) throw failure;
          return encodeAnswerWave(chunks);
        } finally { clearTimeout(timeout); chunks = []; cleanup(); }
      })();
      return stopPromise;
    };
    return { stop, cancel: abort };
  } catch (error) { chunks = []; cleanup(); throw error; }
}
