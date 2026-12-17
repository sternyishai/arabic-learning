import { useCallback, useEffect, useRef, useState } from "react";

const MAX_SECONDS = 4;

/**
 * Recording yourself is offered only when the app runs locally (`npm run dev`).
 * The GitHub Pages build leaves the microphone out for now.
 */
export const RECORDING_ENABLED = import.meta.env.DEV;

export interface Recorder {
  recording: boolean;
  blob: Blob | null;
  url: string | null;
  error: string | null;
  toggle: () => void;
  reset: () => void;
}

/** Tap to record, tap again to stop; stops by itself after MAX_SECONDS. */
export function useRecorder(): Recorder {
  const [recording, setRecording] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const reset = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    setBlob(null);
    setUrl(null);
    setError(null);
  }, []);

  const start = useCallback(async () => {
    reset();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : {});
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        window.clearTimeout(timerRef.current);
        stream.getTracks().forEach((t) => t.stop());
        const b = new Blob(chunks, { type: rec.mimeType });
        setBlob(b);
        setUrl(URL.createObjectURL(b));
        setRecording(false);
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      timerRef.current = window.setTimeout(() => rec.state === "recording" && rec.stop(), MAX_SECONDS * 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [reset]);

  const toggle = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    else void start();
  }, [start]);

  return { recording, blob, url, error, toggle, reset };
}

/** Decode any recorded audio and re-encode it as 16 kHz mono 16-bit WAV (a format Gemini accepts). */
export async function toWav16k(blob: Blob): Promise<ArrayBuffer> {
  const ctx = new AudioContext();
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  await ctx.close();
  const rate = 16000;
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * rate), rate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start();
  const pcm = (await offline.startRendering()).getChannelData(0);

  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); out.setUint32(4, 36 + pcm.length * 2, true); str(8, "WAVE");
  str(12, "fmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  str(36, "data"); out.setUint32(40, pcm.length * 2, true);
  pcm.forEach((v, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true));
  return out.buffer;
}
