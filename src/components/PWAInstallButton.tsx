import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'card' | 'compact';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="p-3.5 rounded-xl bg-[#EAF1EC] border border-[#C9D9CF] text-xs text-[#2F4A3A] flex items-center gap-2">
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>Thuli is installed on your home screen.</span>
        </div>
      );
    }
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    } else {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F9EBEF] border border-[#E9CFD6] text-sm font-medium text-[#964555] hover:bg-[#F2DCE3] transition-colors min-h-[44px]"
        >
          <Download className="w-4 h-4" />
          {isInstallable ? 'Install Thuli app' : isIOS ? 'Add to iPhone home screen' : 'How to install app'}
        </button>
      ) : isInstallable || isIOS ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[#E9CFD6] bg-[#F9EBEF]/70 text-xs font-medium text-[#964555] hover:bg-[#F9EBEF] transition-colors min-h-[38px]"
        >
          <Download className="w-3.5 h-3.5" />
          {isInstallable ? 'Install app' : 'Add to home screen'}
        </button>
      ) : null}

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 bg-[#2B2420]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white border border-[#E8DFD5] rounded-3xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-xl text-[#2B2420]">Install Thuli</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close"
                className="p-1 text-[#6B5F56] hover:text-[#2B2420]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-[#2B2420] leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums text-xs bg-[#F9EBEF] text-[#964555] rounded-full w-5 h-5 flex items-center justify-center shrink-0 mt-0.5">1</span>
                  <span>
                    Tap the <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5" /> Share</strong> button in Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums text-xs bg-[#F9EBEF] text-[#964555] rounded-full w-5 h-5 flex items-center justify-center shrink-0 mt-0.5">2</span>
                  <span>Scroll down and tap <strong>Add to Home Screen</strong>.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-nums text-xs bg-[#F9EBEF] text-[#964555] rounded-full w-5 h-5 flex items-center justify-center shrink-0 mt-0.5">3</span>
                  <span>Tap <strong>Add</strong> — Thuli opens full-screen like a native app.</span>
                </li>
              </ol>
            ) : (
              <p className="text-sm text-[#6B5F56] leading-relaxed">
                Open your browser menu (⋮) and choose <strong>Install app</strong> or <strong>Add to Home screen</strong> so Thuli launches full-screen on your phone or laptop.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#2B2420] text-white text-sm font-medium min-h-[42px]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
