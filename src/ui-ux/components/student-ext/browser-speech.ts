export type BrowserSpeechPhase = 'idle' | 'permission' | 'recording' | 'transcribing' | 'playing';
export interface RecognitionResult { isFinal: boolean; [index: number]: { transcript: string } }
export interface BrowserRecognition {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null; onstart: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
export interface SpeechEnvironment {
  recognition?: new () => BrowserRecognition;
  synthesis?: SpeechSynthesis;
  utterance?: (text: string) => SpeechSynthesisUtterance;
  secure: boolean;
}
export interface SpeechEvents {
  phase(value: BrowserSpeechPhase): void;
  interim(value: string): void;
  transcript(value: string): void;
  error(value: string): void;
}
const errors: Record<string, string> = {
  'not-allowed': 'Microphone chưa được cấp quyền. Hãy cho phép microphone trên trình duyệt rồi thử lại.',
  'service-not-allowed': 'Trình duyệt không cho phép dịch vụ nhận dạng. Bạn vẫn có thể nhập câu trả lời.',
  'network': 'Dịch vụ nhận dạng của trình duyệt chưa kết nối được. Hãy thử lại hoặc nhập câu trả lời.',
  'audio-capture': 'Không tìm thấy microphone sử dụng được. Hãy kiểm tra thiết bị.',
  'no-speech': 'Chưa nhận được lời nói. Bạn có thể thử lại hoặc nhập câu trả lời.',
  'language-not-supported': 'Trình duyệt chưa hỗ trợ ngôn ngữ đã chọn. Bạn có thể nhập câu trả lời.',
};

/** No audio upload or AI endpoint. Only confirmed recognition text leaves this adapter. */
export class BrowserSpeech {
  private generation = 0;
  private disposed = false;
  private busy = false;
  private finishing = false;
  private recognition: BrowserRecognition | null = null;
  private utterance: SpeechSynthesisUtterance | null = null;
  private timer?: ReturnType<typeof setTimeout>;
  private silenceTimer?: ReturnType<typeof setTimeout>;
  private finalText = '';
  private language = 'vi-VN';
  constructor(private readonly environment: SpeechEnvironment, private readonly events: SpeechEvents) {}
  voices() { return this.environment.synthesis?.getVoices() ?? []; }
  capabilities() { return { canSpeak: !!this.environment.synthesis && !!this.environment.utterance,
    canRecognize: this.environment.secure && !!this.environment.recognition }; }
  private clear() {
    clearTimeout(this.silenceTimer); this.silenceTimer = undefined;
    clearTimeout(this.timer); this.timer = undefined;
    const recognition = this.recognition; this.recognition = null;
    if (recognition) { recognition.onstart = recognition.onend = recognition.onresult = recognition.onerror = null; try { recognition.abort(); } catch { /* Already ended. */ } }
    if (this.utterance) {
      this.utterance.onstart = this.utterance.onend = this.utterance.onerror = null;
      this.utterance = null; this.environment.synthesis?.cancel();
    }
    this.busy = false;
    this.finishing = false;
  }
  cancel() { this.generation++; this.clear(); this.finalText = ''; if (!this.disposed) { this.events.interim(''); this.events.phase('idle'); } }
  dispose() { this.disposed = true; this.generation++; this.clear(); }
  listen(text: string, voiceId = '', allowRemote = false, onDone?: () => void) {
    if (this.disposed || this.busy || !text.trim()) return;
    const { synthesis, utterance } = this.environment;
    if (!synthesis || !utterance) { this.events.error('Trình duyệt chưa hỗ trợ đọc câu hỏi. Nội dung vẫn hiển thị bằng chữ.'); return; }
    const voices = this.voices().filter(voice => voice.localService || allowRemote);
    const voice = voiceId ? voices.find(item => item.voiceURI === voiceId)
      : voices.find(item => item.lang.toLowerCase().startsWith('vi') && item.localService)
        ?? voices.find(item => item.lang.toLowerCase().startsWith('vi')) ?? voices[0];
    if (!voice) { this.events.error('Chưa có giọng đọc phù hợp. Hãy chọn giọng có sẵn hoặc tiếp tục đọc câu hỏi bằng chữ.'); return; }
    const own = ++this.generation, speech = utterance(text);
    speech.voice = voice; speech.lang = voice.lang; speech.rate = 1;
    this.utterance = speech; this.busy = true;
    const current = () => !this.disposed && own === this.generation;
    speech.onstart = () => { if (current()) this.events.phase('playing'); };
    speech.onend = () => { if (current()) { this.clear(); this.events.phase('idle'); onDone?.(); } };
    speech.onerror = () => { if (current()) { this.clear(); this.events.phase('idle'); this.events.error('Trình duyệt chưa đọc được câu hỏi. Hãy thử lại hoặc đọc nội dung trên màn hình.'); } };
    try { this.events.phase('playing'); this.timer = setTimeout(() => { if (current()) this.cancel(); }, 180000); synthesis.speak(speech); }
    catch { if (current()) { this.cancel(); this.events.error('Không khởi động được giọng đọc của trình duyệt.'); } }
  }
  record(allowBrowserService: boolean, language = 'vi-VN', automatic = false) {
    if (this.disposed || this.busy) return;
    if (!allowBrowserService) { this.events.error('Hãy xác nhận lựa chọn xử lý giọng nói của trình duyệt trước khi bật microphone.'); return; }
    if (!this.capabilities().canRecognize) { this.events.error('Trình duyệt chưa hỗ trợ nhận dạng giọng nói ở trang này. Hãy dùng HTTPS/localhost và nhập câu trả lời nếu cần.'); return; }
    const own = ++this.generation, current = () => !this.disposed && own === this.generation;
    this.busy = true; this.finalText = ''; this.language = language;
    try {
      const Constructor = this.environment.recognition!;
      const recognition = new Constructor(); this.recognition = recognition;
      recognition.lang = this.language; recognition.continuous = true; recognition.interimResults = true; recognition.maxAlternatives = 1;
      let previousResult: { final: string; preview: string } | undefined;
      const finishAfter = (delay: number) => {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = setTimeout(() => { if (current()) this.finish(); }, delay);
      };
      recognition.onstart = () => {
        if (!current()) return;
        clearTimeout(this.timer);
        this.events.phase('recording');
        this.timer = setTimeout(() => this.finish(), 180000);
        if (automatic && !previousResult) finishAfter(12000);
      };
      recognition.onresult = event => {
        if (!current()) return;
        const finals: string[] = [], interim: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i], text = result?.[0]?.transcript;
          if (typeof text !== 'string') continue;
          (result.isFinal ? finals : interim).push(text.trim());
        }
        const finalText = finals.join(' ').trim(), preview = [finalText, ...interim].filter(Boolean).join(' ');
        if (preview.length > 5000) { this.cancel(); this.events.error('Mỗi câu trả lời tối đa 5.000 ký tự. Hãy nói ngắn hơn hoặc nhập nội dung.'); return; }
        this.finalText = finalText; this.events.interim(preview);
        if (automatic && preview) {
          const changed = previousResult?.final !== finalText || previousResult?.preview !== preview;
          previousResult = { final: finalText, preview };
          // Some engines only finalize their last interim segment when explicitly stopped.
          if (changed && !this.finishing) finishAfter(interim.some(Boolean) ? 5000 : 2800);
        }
      };
      recognition.onend = () => { if (current()) this.complete(automatic && previousResult?.preview !== this.finalText && !!previousResult?.preview); };
      recognition.onerror = event => {
        if (!current()) return;
        const text = this.finalText; this.cancel();
        if (text && !automatic) this.events.transcript(text);
        this.events.error(errors[event.error] ?? 'Nhận dạng giọng nói bị gián đoạn. Bạn có thể thử lại hoặc nhập câu trả lời.');
      };
      this.events.phase('permission');
      this.timer = setTimeout(() => { if (current()) { this.cancel(); this.events.error('Chưa khởi động được microphone. Hãy kiểm tra quyền truy cập rồi thử lại.'); } }, 15000);
      recognition.start();
    } catch { this.cancel(); this.events.error('Trình duyệt không khởi động được nhận dạng giọng nói. Bạn vẫn có thể nhập câu trả lời.'); }
  }
  private complete(hasUnfinalizedWords = false) {
    const text = this.finalText; this.generation++; this.clear(); this.finalText = '';
    this.events.interim(''); this.events.phase('idle');
    if (text && !hasUnfinalizedWords) this.events.transcript(text);
    else this.events.error('Chưa có bản chép lời cuối cùng. Hãy nói lại hoặc nhập câu trả lời.');
  }
  finish() {
    if (this.disposed || !this.recognition || !this.busy || this.finishing) return;
    this.finishing = true;
    clearTimeout(this.silenceTimer);
    const own = this.generation; clearTimeout(this.timer); this.events.phase('transcribing');
    const failStop = this.recognition.onend;
    try { this.recognition.stop(); } catch { failStop?.(); return; }
    if (own === this.generation && this.recognition) this.timer = setTimeout(() => { if (own === this.generation && !this.disposed) failStop?.(); }, 3000);
  }
}

export function browserSpeechEnvironment(): SpeechEnvironment {
  if (typeof window === 'undefined') return { secure: false };
  const browser = window as Window & { SpeechRecognition?: new () => BrowserRecognition; webkitSpeechRecognition?: new () => BrowserRecognition };
  return { secure: window.isSecureContext, recognition: browser.SpeechRecognition ?? browser.webkitSpeechRecognition,
    synthesis: window.speechSynthesis, utterance: typeof SpeechSynthesisUtterance === 'undefined' ? undefined : text => new SpeechSynthesisUtterance(text) };
}
