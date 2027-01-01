import { useEffect, useState } from 'react';
import { Flame, Pause, Play, RotateCcw, Wind, X } from 'lucide-react';

interface ReliefModeModalProps {
  onClose: () => void;
}

const HEAT_PRESETS = [10, 15, 20, 30];

export function ReliefModeModal({ onClose }: ReliefModeModalProps) {
  const [breathing, setBreathing] = useState(true);
  const [breathTick, setBreathTick] = useState(0); // 14s cycle: 0..3 inhale, 4..7 hold, 8..13 exhale

  const [heatMinutes, setHeatMinutes] = useState(15);
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!breathing) return;
    const id = window.setInterval(() => {
      setBreathTick((prev) => (prev + 1) % 14);
    }, 1000);
    return () => window.clearInterval(id);
  }, [breathing]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const phase =
    breathTick < 4 ? 'Inhale slowly' : breathTick < 8 ? 'Hold gently' : 'Exhale softly';
  const phaseSub =
    breathTick < 4
      ? `${4 - breathTick}s`
      : breathTick < 8
      ? `${8 - breathTick}s`
      : `${14 - breathTick}s`;
  const circleScale =
    breathTick < 4
      ? 'scale-110 bg-[#F9EBEF] border-[#B85D6E]'
      : breathTick < 8
      ? 'scale-110 bg-[#F2ECF1] border-[#6E506B]'
      : 'scale-90 bg-[#EAF1EC] border-[#4E6E5B]';

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="fixed inset-0 z-50 bg-[#2B2420]/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#FAF6F1] border border-[#E8DFD5] rounded-3xl p-6 sm:p-7 space-y-6 animate-fade-in">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-[#964555] font-medium">Gentle comfort session</p>
            <h2 className="font-display text-2xl text-[#2B2420]">Relief Mode</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close relief mode"
            className="w-9 h-9 rounded-full bg-white border border-[#E8DFD5] flex items-center justify-center text-[#6B5F56] hover:text-[#2B2420]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Guided 4-4-6 Breathing Circle */}
        <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 flex flex-col items-center gap-4">
          <div className="flex items-center gap-1.5 text-xs text-[#6B5F56]">
            <Wind className="w-3.5 h-3.5 text-[#4E6E5B]" />
            <span>4-4-6 soothing breath</span>
          </div>
          <div className="h-44 flex items-center justify-center">
            <div
              className={`w-36 h-36 rounded-full border-2 flex flex-col items-center justify-center transition-all duration-1000 ease-in-out ${circleScale}`}
            >
              <span className="font-display text-base text-[#2B2420]">{phase}</span>
              <span className="font-mono-nums text-xs text-[#6B5F56] mt-0.5">{phaseSub}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBreathing((b) => !b)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DCD2C7] text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] min-h-[38px]"
          >
            {breathing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {breathing ? 'Pause breathing' : 'Resume breathing'}
          </button>
        </div>

        {/* Heat Pad / Hydration Timer */}
        <div className="bg-white border border-[#E8DFD5] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-[#2B2420]">
              <Flame className="w-4 h-4 text-[#B85D6E]" />
              <span>Warm heat-pad timer</span>
            </div>
            <span className="font-mono-nums text-xl font-semibold text-[#2B2420]">
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {HEAT_PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setHeatMinutes(m);
                  setSecondsLeft(m * 60);
                }}
                className={`py-2 rounded-xl border text-xs font-mono-nums font-medium min-h-[36px] ${
                  heatMinutes === m
                    ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                    : 'bg-[#FAF6F1]/50 border-[#E8DFD5] text-[#6B5F56]'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] min-h-[42px]"
            >
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {timerRunning ? 'Pause timer' : secondsLeft === 0 ? 'Done' : 'Start timer'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setSecondsLeft(heatMinutes * 60);
              }}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-[#DCD2C7] text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] min-h-[42px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
          <p className="text-[11px] text-[#6B5F56] leading-relaxed">
            Sip warm ginger/jeera water while resting. Place a cloth between your skin and the heating pad.
          </p>
        </div>
      </div>
    </div>
  );
}
