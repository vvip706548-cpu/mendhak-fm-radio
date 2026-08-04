import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Heart, Sparkles, Check } from 'lucide-react';
import { GiftSettings } from '../types';

interface GiftCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: GiftSettings;
  onSaveSettings: (newSettings: GiftSettings) => void;
}

export const GiftCustomizerModal: React.FC<GiftCustomizerModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
}) => {
  const [form, setForm] = useState<GiftSettings>(settings);
  const [isSaved, setIsSaved] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(form);
    setIsSaved(true);
    setTimeout(() => {
      setIsSaved(false);
      onClose();
    }, 1000);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm">
        <motion.div
          className="w-full max-w-md glass-panel rounded-3xl p-6 relative border border-white/90 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto"
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#FFD6E7]/60">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🎁</span>
              <div>
                <h3 className="text-xl font-bold font-heading text-[#4A3E3D]">
                  Personalize Your Gift
                </h3>
                <p className="text-xs text-[#8B6B69]">
                  Customize this radio broadcast for your special listener
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-white/80 text-[#8B6B69] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-left">
            <div>
              <label className="block text-xs font-bold text-[#6D2E46] uppercase mb-1">
                Listener Name / Nickname
              </label>
              <input
                type="text"
                value={form.listenerName}
                onChange={(e) => setForm({ ...form, listenerName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 border border-[#FFD6E7] focus:outline-none focus:ring-2 focus:ring-[#FF9A9A] text-sm text-[#4A3E3D]"
                placeholder="e.g. My Dearest Chicku 🐥"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#6D2E46] uppercase mb-1">
                Your Sender Name
              </label>
              <input
                type="text"
                value={form.senderName}
                onChange={(e) => setForm({ ...form, senderName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 border border-[#FFD6E7] focus:outline-none focus:ring-2 focus:ring-[#FF9A9A] text-sm text-[#4A3E3D]"
                placeholder="e.g. Mendhak 🐸"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#6D2E46] uppercase mb-1">
                Landing Page Dedication Line
              </label>
              <input
                type="text"
                value={form.customHeader}
                onChange={(e) => setForm({ ...form, customHeader: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 border border-[#FFD6E7] focus:outline-none focus:ring-2 focus:ring-[#FF9A9A] text-sm text-[#4A3E3D]"
                placeholder="Made with love for one special listener."
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#6D2E46] uppercase mb-1">
                Personal Secret Love Note
              </label>
              <textarea
                value={form.customSecretMessage}
                onChange={(e) => setForm({ ...form, customSecretMessage: e.target.value })}
                rows={3}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 border border-[#FFD6E7] focus:outline-none focus:ring-2 focus:ring-[#FF9A9A] text-sm text-[#4A3E3D]"
                placeholder="Write your secret heart message here..."
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full glass-button py-3 rounded-2xl text-[#6D2E46] font-bold font-heading flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSaved ? (
                  <>
                    <Check className="w-5 h-5 text-emerald-600" />
                    <span>Saved with Love!</span>
                  </>
                ) : (
                  <>
                    <Heart className="w-4 h-4 fill-current text-[#FF9A9A]" />
                    <span>Save & Update Gift</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
