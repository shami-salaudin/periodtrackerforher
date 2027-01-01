import { useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';
import { playHeartbeatPulseTone, unlockAudio, vibratePattern } from '../lib/soundEffects';

interface HoldHeartbeatButtonProps {
  partnerName: string;
  onSend: () => Promise<void> | void;
  compact?: boolean;
}

const HOLD_DURATION_MS = 1200;

export function HoldHeartbeatButton({ partnerName, onSend, compact = false }: HoldHeartbeatButtonProps) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sentJustNow, setSentJustNow] = useState(false);
  const [sending, setSending] = useState(false);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const stopHold = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    if (!completedRef.current) {
      setProgress(0);
    }
  };

  const triggerHeartbeat = async () => {
    completedRef.current = true;
    setHolding(false);
    setProgress(100);
    setSending(true);
    playHeartbeatPulseTone();
    try {
      await onSend();
      setSentJustNow(true);
      window.setTimeout(() => {
        setSentJustNow(false);
        setProgress(0);
      }, 2400);
    } finally {
      setSending(false);
    }
  };

  const startHold = () => {
    if (sending || sentJustNow) return;
    unlockAudio();
    vibratePattern(35);
    completedRef.current = false;
    setHolding(true);
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100) {
        rafRef.current = null;
        void triggerHeartbeat();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const radius = compact ? 18 : 22;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (progress / 100) * circumference;

  return (
    <button
      type="button"
      onPointerDown={startHold}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      onPointerCancel={stopHold}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !holding) {
          e.preventDefault();
          void triggerHeartbeat();
        }
      }}
      disabled={sending}
      aria-label={`Hold to send a live heartbeat pulse to ${partnerName}`}
      className={`select-none touch-none inline-flex items-center gap-3 rounded-2xl border text-left transition-all ${
        compact ? 'px-3.5 py-2.5 min-h-[48px]' : 'px-4 py-3 min-h-[56px] w-full sm:w-auto'
      } ${
        sentJustNow
          ? 'bg-[#B85D6E] border-[#964555] text-white'
          : holding
          ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#6B2F3B] scale-[0.98]'
          : 'bg-white border-[#E9CFD6] text-[#2B2420] hover:bg-[#F9EBEF]/65'
      }`}
    >
      <div className="relative flex items-center justify-center shrink-0" style={{ width: compact ? 42 : 50, height: compact ? 42 : 50 }}>
        <svg className="-rotate-90 w-full h-full" viewBox={compact ? '0 0 42 42' : '0 0 50 50'}>
          <circle
            cx={compact ? 21 : 25}
            cy={compact ? 21 : 25}
            r={radius}
            fill="none"
            stroke={sentJustNow ? 'rgba(255,255,255,0.35)' : '#F2E5EA'}
            strokeWidth="3"
          />
          <circle
            cx={compact ? 21 : 25}
            cy={compact ? 21 : 25}
            r={radius}
            fill="none"
            stroke={sentJustNow ? '#FFFFFF' : '#B85D6E'}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <Heart
          className={`absolute w-4 h-4 transition-transform ${
            sentJustNow
              ? 'fill-white text-white scale-110'
              : holding
              ? 'fill-[#B85D6E] text-[#B85D6E] scale-125'
              : 'fill-[#F3DCE3] text-[#B85D6E]'
          }`}
        />
      </div>
      <div className="min-w-0">
        <p className={`text-xs font-semibold leading-tight ${sentJustNow ? 'text-white' : 'text-[#2B2420]'}`}>
          {sentJustNow
            ? `Heartbeat reached ${partnerName} ♡`
            : holding
            ? 'Keep holding… feeling close ♡'
            : `Hold to send heartbeat`}
        </p>
        <p className={`text-[11px] leading-tight mt-0.5 ${sentJustNow ? 'text-white/90' : 'text-[#6B5F56]'}`}>
          {sentJustNow ? 'Buzzing softly on their phone' : `Press & hold 1.2s for ${partnerName}`}
        </p>
      </div>
    </button>
  );
}
