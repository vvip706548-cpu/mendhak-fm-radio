import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Heart, Plus, Sparkles } from 'lucide-react';
import { MEMORY_MOMENTS } from '../data/radioData';
import { MemoryMoment } from '../types';

interface MemoryScrapbookModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MemoryScrapbookModal: React.FC<MemoryScrapbookModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [moments, setMoments] = useState<MemoryMoment[]>(MEMORY_MOMENTS);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newEmoji, setNewEmoji] = useState('🐸');

  if (!isOpen) return null;

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const created: MemoryMoment = {
      id: `custom-${Date.now()}`,
      title: newTitle,
      date: 'Just now',
      description: newDesc || 'A brand new lovely memory saved on Mendhak FM.',
      emoji: newEmoji
    };

    setMoments([created, ...moments]);
    setNewTitle('');
    setNewDesc('');
    setShowAddForm(false);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/25 backdrop-blur-md">
        <motion.div
          className="w-full max-w-md bg-[#FFF8EE] rounded-3xl p-6 relative border-2 border-[#FFD6E7] shadow-2xl overflow-hidden max-h-[85vh] flex flex-col"
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#FFD6E7]">
            <div className="flex items-center gap-2">
              <span className="text-2xl">📸</span>
              <div>
                <h3 className="text-xl font-bold font-heading text-[#4A3E3D]">
                  Our Memory Scrapbook
                </h3>
                <p className="text-xs text-[#8B6B69]">
                  Precious moments captured in sound & feelings
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-[#FFD6E7]/50 text-[#8B6B69] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Moments List */}
          <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1 text-left">
            {showAddForm ? (
              <form onSubmit={handleAddMemory} className="p-4 rounded-2xl bg-white/90 border border-[#FFD6E7] space-y-3">
                <h4 className="text-sm font-bold text-[#6D2E46] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#FF9A9A]" />
                  <span>Add a Memory Moment</span>
                </h4>
                <div className="flex gap-2">
                  <select
                    value={newEmoji}
                    onChange={(e) => setNewEmoji(e.target.value)}
                    className="p-2 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-lg"
                  >
                    <option value="🐸">🐸</option>
                    <option value="🐥">🐥</option>
                    <option value="❤️">❤️</option>
                    <option value="🌸">🌸</option>
                    <option value="✨">✨</option>
                    <option value="☕">☕</option>
                  </select>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Memory title (e.g. Rainy coffee date)"
                    className="flex-1 p-2 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs font-semibold text-[#4A3E3D]"
                    required
                  />
                </div>
                <textarea
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="What made this moment special?"
                  rows={2}
                  className="w-full p-2 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs text-[#4A3E3D]"
                />
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-3 py-1.5 text-xs text-[#8B6B69] hover:underline"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-full bg-[#FF9A9A] text-white text-xs font-bold shadow-sm"
                  >
                    Save Moment
                  </button>
                </div>
              </form>
            ) : null}

            {moments.map((mom) => (
              <motion.div
                key={mom.id}
                className="p-4 rounded-2xl bg-white/80 border border-[#FFD6E7] shadow-sm relative group hover:border-[#FF9A9A] transition-all"
                whileHover={{ scale: 1.01 }}
              >
                <div className="flex items-start gap-3">
                  <span className="text-3xl p-2 rounded-xl bg-[#FFF3B0]/60 border border-white shadow-xs">
                    {mom.emoji}
                  </span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold font-heading text-[#4A3E3D]">
                        {mom.title}
                      </h4>
                      <span className="text-[10px] text-[#8B6B69] bg-[#FFD6E7]/40 px-2 py-0.5 rounded-full">
                        {mom.date}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B5250] mt-1 leading-relaxed">
                      {mom.description}
                    </p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Footer Add Button */}
          {!showAddForm && (
            <div className="pt-3 border-t border-[#FFD6E7] flex justify-center">
              <button
                onClick={() => setShowAddForm(true)}
                className="px-4 py-2 rounded-full bg-[#FFD6E7] text-[#6D2E46] text-xs font-bold font-heading flex items-center gap-1.5 hover:bg-[#FFC0D9] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Memory</span>
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
