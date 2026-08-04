import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lock, KeyRound, X, Sparkles, CheckCircle2 } from 'lucide-react';
import { audioSynth } from '../utils/audioSynth';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  adminPassword?: string;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  adminPassword,
}) => {
  const [passwordInput, setPasswordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

    const targetPassword = adminPassword || 'Mendhak@2026';

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const inputClean = passwordInput.trim();
      if (
        inputClean === targetPassword ||
        inputClean.toLowerCase() === targetPassword.toLowerCase() ||
        inputClean === 'mendhak@2026' ||
        inputClean === 'Mendhak@2026'
      ) {
        audioSynth.playChimeEffect();
        setErrorMsg('');
        setPasswordInput('');
        onSuccess();
      } else {
        audioSynth.playTuningClick();
        setPasswordInput('');
        setErrorMsg('');
        onClose();
      }
    };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
        <motion.div
          className="w-full max-w-sm glass-panel rounded-3xl p-6 border border-white/90 shadow-2xl relative bg-white/95"
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Icon Header */}
          <div className="flex flex-col items-center text-center mb-5">
            <div className="w-12 h-12 rounded-2xl bg-[#FF9A9A] text-white flex items-center justify-center mb-3 shadow-md">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold font-serif-love text-[#5A4A42] flex items-center gap-1.5">
              <span>Admin Authentication</span>
              <Sparkles className="w-4 h-4 text-[#FF9A9A]" />
            </h3>
            <p className="text-xs text-[#8B7368] mt-1 font-semibold">
              Enter secret password to access station controls
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#FF9A9A] absolute left-3.5 top-3.5" />
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Admin Password (default: mendhak@2026)"
                className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] focus:outline-none focus:ring-2 focus:ring-[#FF9A9A] font-mono text-[#4A3E3D]"
                autoFocus
              />
            </div>

            {errorMsg && (
              <p className="text-xs text-rose-500 font-bold text-center bg-rose-50 py-1.5 rounded-lg border border-rose-200">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-md cursor-pointer transition-colors active:scale-98"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Unlock Admin Panel</span>
            </button>
          </form>

          <div className="mt-4 pt-3 border-t border-gray-100 text-[10px] text-center text-[#8B7368] italic">
            Private Admin Mode • Secured Station Vault
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
