import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Trash2 } from 'lucide-react';
import { blobToDataUrl, pickSupportedAudioMime } from '../lib/mediaUtils';

interface VoiceNoteRecorderProps {
  value: string;
  onChange: (dataUrl: string) => void;
  label?: string;
  maxSeconds?: number;
}

export function VoiceNoteRecorder({
  value,
  onChange,
  label = 'Record short voice note',
  maxSeconds = 25,
}: VoiceNoteRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const cleanup = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => cleanup, []);

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickSupportedAudioMime();
      const options: MediaRecorderOptions = { audioBitsPerSecond: 24000 };
      if (mimeType) options.mimeType = mimeType;

      const rec = new MediaRecorder(stream, options);
      recorderRef.current = rec;

      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      rec.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        cleanup();
        try {
          const dataUrl = await blobToDataUrl(blob);
          if (dataUrl.length > 345000) {
            setError('Recording was slightly too large for cloud sync. Please record 15–20 seconds.');
            return;
          }
          onChange(dataUrl);
        } catch {
          setError('Could not save recording. Please try again.');
        }
      };

      rec.start(250);
      setSeconds(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setSeconds((prev) => {
          const next = prev + 1;
          if (next >= maxSeconds) {
            stopRecording();
          }
          return next;
        });
      }, 1000);
    } catch {
      cleanup();
      setError('Microphone permission was denied.');
    }
  };

  return (
    <div className="space-y-2">
      {!value ? (
        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={() => void startRecording()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCD2C7] bg-white text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] min-h-[38px]"
            >
              <Mic className="w-3.5 h-3.5 text-[#B85D6E]" />
              {label}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#964555] text-white text-xs font-medium min-h-[38px]"
            >
              <Square className="w-3 h-3 fill-white" />
              Stop recording · <span className="font-mono-nums">{seconds}s / {maxSeconds}s</span>
            </button>
          )}
          <span className="text-[11px] text-[#6B5F56]">Up to {maxSeconds}s warm audio</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 bg-[#FAF6F1] border border-[#E8DFD5] rounded-xl p-2.5">
          <audio controls src={value} className="h-8 flex-1 min-w-[180px]" preload="metadata" />
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Remove recorded voice note"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E9CFD6] bg-white text-xs text-[#964555] hover:bg-[#F9EBEF] min-h-[34px]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove
          </button>
        </div>
      )}
      {error && <p className="text-xs text-[#964555]">{error}</p>}
    </div>
  );
}
