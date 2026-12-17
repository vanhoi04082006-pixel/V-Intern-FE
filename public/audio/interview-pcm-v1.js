// Same-origin AudioWorklet. No network, speech service or recording persistence.
class InterviewPcmProcessor extends globalThis.AudioWorkletProcessor {
  constructor() {
    super();
    if (globalThis.sampleRate !== 16000) throw new Error('Expected actual 16000 Hz audio context');
    this.batch = new Int16Array(1024); this.used = 0; this.total = 0; this.stopped = false;
    this.port.onmessage = event => { if (event.data?.type === 'stop') this.finish(false); };
  }
  flush() {
    if (!this.used) return;
    const samples = this.batch.slice(0, this.used);
    this.port.postMessage({ type: 'pcm', samples }, [samples.buffer]); this.used = 0;
  }
  finish(limit) {
    if (this.stopped) return;
    this.stopped = true; this.flush(); this.port.postMessage({ type: 'end', limit });
  }
  process(inputs) {
    if (this.stopped) return false;
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const value of channel) {
      const finite = Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
      this.batch[this.used++] = Math.round(finite * (finite < 0 ? 32768 : 32767)); this.total++;
      if (this.used === this.batch.length) this.flush();
      if (this.total === 16000 * 180) { this.finish(true); return false; }
    }
    return true;
  }
}
globalThis.registerProcessor('interview-pcm-v1', InterviewPcmProcessor);
