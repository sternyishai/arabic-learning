import { useCallback, useEffect, useRef, useState } from "react";

const MAX_SECONDS = 4;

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
