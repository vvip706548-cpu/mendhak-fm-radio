import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Download, X, Sparkles, Smartphone } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PWAInstallBannerProps {
  onVisibilityChange?: (visible: boolean) => void;
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({ onVisibilityChange }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isDismissed, setIsDismissed] = useState<boolean>(false);
  const [isStandalone, setIsStandalone] = useState<boolean>(false);

  const isVisible = !isStandalone && !isDismissed;

  useEffect(() => {
    onVisibilityChange?.(isVisible);
  }, [isVisible, onVisibilityChange]);

  useEffect(() => {
    // Check if app is already running in standalone mode (installed PWA)
    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone
    ) {
      setIsStandalone(true);
      return;
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    triggerHaptic('success');
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else {
      // iOS / unsupported desktop instruction alert
      alert(
        'To install Mendhak FM on your device:\n\n' +
        '• iPhone/iPad: Tap the Share button 📤 in Safari and select "Add to Home Screen" 📲\n' +
        '• Android/Chrome: Tap the 3-dots menu ⠇ and select "Install App" or "Add to Home Screen"'
      );
    }
  };

  if (isStandalone || isDismissed) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] left-4 right-4 sm:bottom-5 sm:right-28 sm:left-auto z-40 max-w-sm p-3.5 rounded-2xl bg-gradient-to-r from-[#FFD6E7] via-[#FFF8EE] to-[#FFF3B0] border-2 border-white/90 shadow-xl backdrop-blur-md flex items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#FF9A9A] text-white flex items-center justify-center font-bold text-xl shadow-xs shrink-0">
            🐸
          </div>
          <div>
            <h4 className="text-xs font-black text-[#6D2E46] flex items-center gap-1">
              <span>Install Mendhak FM App</span>
              <Sparkles className="w-3 h-3 text-amber-500 fill-current" />
            </h4>
            <p className="text-[10px] text-[#8B6B69] font-semibold line-clamp-1">
              Listen anytime offline on your home screen
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleInstallClick}
            className="px-3 py-1.5 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white text-xs font-bold shadow-xs flex items-center gap-1 transition-transform active:scale-95 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
          <button
            onClick={() => {
              triggerHaptic('light');
              setIsDismissed(true);
            }}
            className="p-1 rounded-xl hover:bg-black/5 text-[#8B6B69] cursor-pointer"
            title="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
