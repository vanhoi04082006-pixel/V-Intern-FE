"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserSpeech, browserSpeechEnvironment, type BrowserSpeechPhase } from './browser-speech';
import type { MeetingQuestion } from './interview-meeting';

interface Options {
  sessionId: string; active: boolean; question: MeetingQuestion | null; roomVersion: number;
  onDevicePermission?: () => () => void;
  onTranscript(text: string): void; onError(error: string): void;
}
export function useBrowserMeetingMedia(options: Options) {
  const key = `${options.sessionId}:${options.question?.id ?? ''}:${options.question?.kind ?? ''}:${options.roomVersion}:${options.active}`;
  const [state, setState] = useState<{ key: string; phase: BrowserSpeechPhase; interim: string }>({ key: '', phase: 'idle', interim: '' });
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [capabilities, setCapabilities] = useState({ canSpeak: false, canRecognize: false });
  const latest = useRef(options), engine = useRef<BrowserSpeech | null>(null);
  useEffect(() => { latest.current = options; }, [options]);
  useEffect(() => {
    let closed = false;
    let finishPermission: (() => void) | undefined;
    const environment = browserSpeechEnvironment();
    const current = new BrowserSpeech(environment, {
      phase: phase => {
        if (phase === 'permission') finishPermission = latest.current.onDevicePermission?.();
        else { finishPermission?.(); finishPermission = undefined; }
        setState(old => ({ ...old, key, phase }));
      },
      interim: interim => setState(old => ({ ...old, key, interim })),
      transcript: text => { if (latest.current.active) latest.current.onTranscript(text); },
      error: error => latest.current.onError(error),
    });
    engine.current = current;
    const updateVoices = () => { if (!closed) { setCapabilities(current.capabilities()); setVoices(current.voices()); } };
    queueMicrotask(() => { if (!closed) { setState({ key, phase: 'idle', interim: '' }); updateVoices(); } });
    environment.synthesis?.addEventListener('voiceschanged', updateVoices);
    return () => { closed = true; current.dispose(); finishPermission?.(); if (engine.current === current) engine.current = null; environment.synthesis?.removeEventListener('voiceschanged', updateVoices); };
  }, [key, options.question?.text, options.question?.clarification]);
  const record = useCallback((consent: boolean, language: string, automatic = false) => {
    if (latest.current.active) engine.current?.record(consent, language, automatic);
  }, []);
  const listen = useCallback((voice: string, consent: boolean, onDone?: () => void) => {
    if (latest.current.active && latest.current.question) engine.current?.listen(latest.current.question.clarification ?? latest.current.question.text, voice, consent, onDone);
  }, []);
  const finish = useCallback(() => engine.current?.finish(), []), cancel = useCallback(() => engine.current?.cancel(), []);
  return {
    phase: state.key === key ? state.phase : 'idle' as const,
    interim: state.key === key ? state.interim : '', voices, ...capabilities,
    record, listen, finish, cancel,
  };
}
