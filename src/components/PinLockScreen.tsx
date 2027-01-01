import { useEffect, useState } from 'react';
import { Delete, Heart, Lock } from 'lucide-react';

const PIN_HASH_KEY = 'thuli_pin_hash_v1';
const PIN_AUTO_LOCK_KEY = 'thuli_pin_autolock_v1';

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`thuli-private-salt-v1:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hasPinLock(): boolean {
  try {
    return Boolean(localStorage.getItem(PIN_HASH_KEY));
  } catch {
    return false;
  }
}

export function getPinAutoLock(): boolean {
  try {
    return localStorage.getItem(PIN_AUTO_LOCK_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setPinAutoLock(enabled: boolean): void {
  try {
    localStorage.setItem(PIN_AUTO_LOCK_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage errors
  }
}

export async function savePinLock(pin: string): Promise<void> {
  const hash = await hashPin(pin);
  localStorage.setItem(PIN_HASH_KEY, hash);
}

export function clearPinLock(): void {
  localStorage.removeItem(PIN_HASH_KEY);
}

export async function verifyPinLock(pin: string): Promise<boolean> {
  const stored = localStorage.getItem(PIN_HASH_KEY);
  if (!stored) return true;
  const hash = await hashPin(pin);
  return hash === stored;
}

interface PinLockScreenProps {
  onUnlock: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

export function PinLockScreen({ onUnlock }: PinLockScreenProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (digits.length !== 4) return;
    setChecking(true);
    void verifyPinLock(digits).then((ok) => {
      setChecking(false);
      if (ok) {
        onUnlock();
      } else {
        setError('Incorrect passcode. Try again.');
        setDigits('');
      }
    });
  }, [digits, onUnlock]);

  const handleKey = (key: string) => {
    if (checking) return;
    setError('');
    if (key === 'del') {
      setDigits((prev) => prev.slice(0, -1));
      return;
    }
    if (!key || digits.length >= 4) return;
    setDigits((prev) => prev + key);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#FAF6F1] flex items-center justify-center p-6">
      <div className="w-full max-w-xs text-center space-y-6 animate-fade-in">
        <div className="space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#F9EBEF] text-[#B85D6E] flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <p className="font-display text-2xl text-[#2B2420]">
            Thuli <span className="font-tamil text-sm text-[#B85D6E]">துளி</span>
          </p>
          <p className="text-xs text-[#6B5F56]">Enter your 4-digit passcode to unlock</p>
        </div>

        <div className="flex items-center justify-center gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`w-3.5 h-3.5 rounded-full border transition-all ${
                idx < digits.length
                  ? 'bg-[#B85D6E] border-[#B85D6E] scale-110'
                  : 'bg-white border-[#CFC5BA]'
              }`}
            />
          ))}
        </div>

        {error && <p className="text-xs text-[#964555] font-medium">{error}</p>}

        <div className="grid grid-cols-3 gap-3 pt-2">
          {KEYS.map((key, i) => {
            if (!key) return <div key={`empty-${i}`} />;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleKey(key)}
                aria-label={key === 'del' ? 'Backspace' : key}
                className="h-14 rounded-2xl bg-white border border-[#E8DFD5] text-lg font-mono-nums font-medium text-[#2B2420] hover:bg-[#F9EBEF] active:scale-95 transition-all flex items-center justify-center"
              >
                {key === 'del' ? <Delete className="w-5 h-5 text-[#6B5F56]" /> : key}
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-[#6B5F56] inline-flex items-center gap-1 justify-center">
          <Heart className="w-3 h-3 fill-[#B85D6E] text-[#B85D6E]" />
          Locked privately on this device
        </p>
      </div>
    </div>
  );
}
