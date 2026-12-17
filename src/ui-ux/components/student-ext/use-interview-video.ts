"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { getInterviewVideoPolicy, uploadInterviewVideo } from '@/ui-ux/lib/api/interview-video';

const MIME = 'video/webm;codecs=vp8';

export function useInterviewVideo(session: string, active: boolean, camera: MediaStream | null) {
  const [policy, setPolicy] = useState<Awaited<ReturnType<typeof getInterviewVideoPolicy>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [retry, setRetry] = useState(0);
  const current = useRef<{ stop(): Promise<void> } | null>(null);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    void getInterviewVideoPolicy(controller.signal).then(data => {
      if (!controller.signal.aborted) { setPolicy(data); setError(null); }
    }).catch(() => {
      if (!controller.signal.aborted) setError('Chưa tải được chính sách ghi hình.');
    });
    return () => controller.abort();
  }, [active, session, retry]);

  useEffect(() => {
    if (!policy?.enabled || !active || !camera || error) return;
    let running = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let recorder: MediaRecorder | undefined;
    let complete: Promise<void> = Promise.resolve();
    const stop = () => {
      running = false;
      clearTimeout(timer);
      if (recorder?.state === 'recording') recorder.stop();
      return complete;
    };
    const start = () => {
      if (!running) return;
      const parts: Blob[] = [];
      try {
        recorder = new MediaRecorder(camera, { mimeType: MIME, videoBitsPerSecond: 160_000 });
        complete = new Promise(resolve => {
          const segment = recorder!;
          segment.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
          segment.onerror = () => {
            running = false;
            clearTimeout(timer);
            setRecording(false);
            setError('Ghi hình bị gián đoạn.');
            resolve();
          };
          segment.onstop = () => {
            clearTimeout(timer);
            setRecording(false);
            const video = new Blob(parts, { type: MIME });
            parts.length = 0;
            const saved = video.size ? uploadInterviewVideo(session, crypto.randomUUID(), video, AbortSignal.timeout(8000)) : Promise.resolve();
            void saved.then(() => { resolve(); start(); }).catch(() => {
              running = false;
              setError('Chưa lưu được một đoạn video phỏng vấn.');
              resolve();
            });
          };
        });
        recorder.start();
        setRecording(true);
        timer = setTimeout(() => { if (recorder?.state === 'recording') recorder.stop(); }, 20_000);
      } catch {
        running = false;
        setError('Trình duyệt chưa ghi được video WebM.');
      }
    };
    const handle = { stop };
    current.current = handle;
    const next = setTimeout(start, 0);
    return () => { clearTimeout(next); void stop(); if (current.current === handle) current.current = null; };
  }, [active, camera, error, policy, session]);

  return {
    policy, recording, error,
    reload: () => setRetry(value => value + 1),
    flush: useCallback(() => current.current?.stop() ?? Promise.resolve(), []),
  };
}
