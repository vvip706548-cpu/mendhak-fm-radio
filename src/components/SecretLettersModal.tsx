import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Heart, Sparkles, Send } from 'lucide-react';
import { RadioStation, GiftSettings } from '../types';

interface SecretLettersModalProps {
  isOpen: boolean;
  onClose: () => void;
  station: RadioStation;
  settings?: GiftSettings;
}

export const SecretLettersModal: React.FC<SecretLettersModalProps> = ({
  isOpen,
  onClose,
  station,
  settings,
}) => {
  if (!isOpen) return null;

  const senderName = settings?.senderName || 'Mendhak';
  const listenerName = settings?.listenerName || 'Special Listener';
  const customSecretMessage = settings?.customSecretMessage;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/25 backdrop-blur-md">
        <motion.div
          className="w-full max-w-md bg-[#FFF8EE] rounded-3xl p-6 relative border-2 border-[#FFD6E7] shadow-2xl overflow-hidden max-h-[85vh] overflow-y-auto"
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
        >
          {/* Subtle Stamp Decoration */}
          <div className="absolute top-4 right-12 w-12 h-14 border-2 border-dashed border-[#FF9A9A]/60 rounded-lg p-1 bg-[#FFD6E7]/30 rotate-6 flex flex-col items-center justify-center text-center select-none pointer-events-none">
            <span className="text-xs">💌</span>
            <span className="text-[9px] font-bold text-[#6D2E46] mt-0.5">LOVE FM</span>
          </div>

          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-[#FFD6E7]/50 text-[#8B6B69] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Header */}
          <div className="text-left mb-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFD6E7] text-[#6D2E46] text-xs font-bold tracking-wider uppercase mb-2">
              <span>Station {station.frequency} FM Letter</span>
            </div>
            <h3 className="text-2xl font-bold font-serif-love text-[#4A3E3D]">
              {station.secretLetter.title}
            </h3>
            <p className="text-xs text-[#8B6B69] mt-1 font-medium">
              Written by {senderName} for {listenerName}
            </p>
          </div>

          {/* Stationary Paper Body */}
          <div className="my-4 p-5 rounded-2xl bg-white/90 border border-[#FFD8C2] shadow-sm text-left relative font-romantic text-lg sm:text-xl text-[#5C4341] leading-relaxed whitespace-pre-line">
            <div className="absolute top-3 right-3 text-xl opacity-30">🌸</div>
            {station.secretLetter.content}
          </div>

          {/* P.S. Note Box */}
          {station.secretLetter.pSNote && (
            <div className="p-3.5 rounded-xl bg-[#FFF3B0]/70 border border-[#FFD6E7] text-xs text-[#6B5250] font-semibold text-left flex items-start gap-2">
              <span className="text-base">✨</span>
              <span>{station.secretLetter.pSNote}</span>
            </div>
          )}

          {/* Personal Secret Message from Settings */}
          {customSecretMessage && (
            <div className="mt-3 p-3.5 rounded-xl bg-[#FFD6E7]/50 border border-[#FF9A9A]/40 text-xs text-[#6D2E46] italic text-left">
              <strong>Personal Note:</strong> "{customSecretMessage}"
            </div>
          )}

          {/* Action Footer */}
          <div className="mt-6 flex items-center justify-between">
            <div className="flex items-center gap-1 text-xs text-[#8B6B69] font-medium">
              <Heart className="w-3.5 h-3.5 text-[#FF9A9A] fill-current animate-pulse" />
              <span>Forever Broadcast</span>
            </div>
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-full bg-[#FF9A9A] text-white font-bold font-heading text-xs shadow-md hover:bg-[#FF8282] transition-colors cursor-pointer"
            >
              Keep Close to Heart ❤️
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
