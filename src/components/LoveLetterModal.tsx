import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Heart, ChevronLeft, ChevronRight, Volume2, VolumeX, Sparkles, BookOpen } from 'lucide-react';
import { LoveLetterData, GiftSettings } from '../types';
import { DEFAULT_LOVE_LETTER } from '../data/radioData';
import { audioSynth } from '../utils/audioSynth';

interface LoveLetterModalProps {
  isOpen: boolean;
  onClose: () => void;
  giftSettings?: GiftSettings;
}

export const LoveLetterModal: React.FC<LoveLetterModalProps> = ({
  isOpen,
  onClose,
  giftSettings,
}) => {
  const letter: LoveLetterData = giftSettings?.loveLetter || DEFAULT_LOVE_LETTER;
  const pages = letter.pages && letter.pages.length > 0 ? letter.pages : DEFAULT_LOVE_LETTER.pages;

  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const [showHeartBurst, setShowHeartBurst] = useState(false);

  // Start soft background music when opened
  useEffect(() => {
    if (isOpen) {
      setCurrentPageIndex(0);
      if (!isMusicMuted) {
        audioSynth.startSoftLetterMusic(letter.bgMusicPreset || 'soft_piano');
      }
    } else {
      audioSynth.stopSoftLetterMusic();
    }

    return () => {
      audioSynth.stopSoftLetterMusic();
    };
  }, [isOpen, isMusicMuted, letter.bgMusicPreset]);

  if (!isOpen) return null;

  const toggleMusic = () => {
    if (isMusicMuted) {
      setIsMusicMuted(false);
      audioSynth.startSoftLetterMusic(letter.bgMusicPreset || 'soft_piano');
    } else {
      setIsMusicMuted(true);
      audioSynth.stopSoftLetterMusic();
    }
  };

  const handleNextPage = () => {
    if (currentPageIndex < pages.length - 1) {
      setDirection('next');
      audioSynth.playPageTurnSound();
      setCurrentPageIndex((prev) => prev + 1);
    }
  };

  const handlePrevPage = () => {
    if (currentPageIndex > 0) {
      setDirection('prev');
      audioSynth.playPageTurnSound();
      setCurrentPageIndex((prev) => prev - 1);
    }
  };

  const handleHeartBurst = () => {
    setShowHeartBurst(true);
    audioSynth.playChimeEffect();
    setTimeout(() => setShowHeartBurst(false), 2000);
  };

  const activePage = pages[currentPageIndex] || pages[0];

  // Variants for 3D page turn effect
  const pageVariants = {
    initial: (dir: 'next' | 'prev') => ({
      opacity: 0,
      rotateY: dir === 'next' ? 45 : -45,
      x: dir === 'next' ? 80 : -80,
      scale: 0.95,
    }),
    animate: {
      opacity: 1,
      rotateY: 0,
      x: 0,
      scale: 1,
      transition: {
        type: 'spring',
        stiffness: 260,
        damping: 24,
      },
    },
    exit: (dir: 'next' | 'prev') => ({
      opacity: 0,
      rotateY: dir === 'next' ? -45 : 45,
      x: dir === 'next' ? -80 : 80,
      scale: 0.95,
      transition: {
        duration: 0.25,
      },
    }),
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-md overflow-y-auto">
        <motion.div
          className="relative w-full max-w-lg bg-[#FFFDF6] rounded-3xl p-5 sm:p-7 border-4 border-[#FFD6E7] shadow-2xl overflow-hidden my-auto"
          initial={{ opacity: 0, scale: 0.88, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.88, y: 30 }}
          transition={{ type: 'spring', damping: 25 }}
        >
          {/* Heart burst floating effect */}
          {showHeartBurst && (
            <div className="absolute inset-0 pointer-events-none z-40 flex items-center justify-center">
              {[...Array(12)].map((_, i) => (
                <motion.div
                  key={i}
                  className="absolute text-2xl"
                  initial={{ opacity: 1, scale: 0.5, x: 0, y: 0 }}
                  animate={{
                    opacity: 0,
                    scale: 1.8,
                    x: (Math.random() - 0.5) * 260,
                    y: (Math.random() - 0.5) * 260,
                  }}
                  transition={{ duration: 1.5, ease: 'easeOut' }}
                >
                  💖
                </motion.div>
              ))}
            </div>
          )}

          {/* Vintage Postage Stamp & Wax Seal Decoration */}
          <div className="absolute top-4 right-14 w-12 h-14 border-2 border-dashed border-[#FF9A9A]/70 rounded-xl p-1 bg-[#FFD6E7]/40 rotate-6 flex flex-col items-center justify-center text-center select-none pointer-events-none shadow-xs">
            <span className="text-sm">{letter.sealEmoji || '💌'}</span>
            <span className="text-[8px] font-extrabold text-[#6D2E46] mt-0.5 tracking-tighter">
              LOVE AIRMAIL
            </span>
          </div>

          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/80 hover:bg-[#FFD6E7] text-[#6D2E46] transition-colors cursor-pointer shadow-xs z-30"
            title="Close Letter"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header Bar with Music Toggle */}
          <div className="flex items-center justify-between mb-3 border-b border-[#FFD6E7] pb-2.5">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-[#FFD6E7] text-[#6D2E46]">
                <BookOpen className="w-4 h-4" />
              </span>
              <div>
                <h4 className="text-xs font-bold text-[#6D2E46] uppercase tracking-wider">
                  Handwritten Love Letter
                </h4>
                <p className="text-[10px] text-[#8B7368] font-medium">
                  To: {letter.recipientName || giftSettings?.listenerName || 'My Special Someone'}
                </p>
              </div>
            </div>

            {/* Background Music Toggle Button */}
            <button
              onClick={toggleMusic}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs mr-8 sm:mr-0 ${
                !isMusicMuted
                  ? 'bg-[#FF9A9A] text-white animate-pulse'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
              title={isMusicMuted ? 'Play Soft Reading Music' : 'Mute Reading Music'}
            >
              {!isMusicMuted ? (
                <>
                  <Volume2 className="w-3 h-3" />
                  <span>Soft Melody On</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3 h-3" />
                  <span>Music Muted</span>
                </>
              )}
            </button>
          </div>

          {/* Title and Date Subhead */}
          <div className="text-left mb-2">
            <h3 className="text-xl sm:text-2xl font-bold font-serif-love text-[#4A3E3D] leading-tight">
              {letter.title || 'A Love Letter For You'}
            </h3>
            {letter.subtitle && (
              <p className="text-xs text-[#8B7368] italic mt-0.5">{letter.subtitle}</p>
            )}
          </div>

          {/* 3D Page Turn Animation Stage */}
          <div
            className="my-3 min-h-[220px] sm:min-h-[250px] p-5 sm:p-6 rounded-2xl bg-[#FFFDF6] border-2 border-[#FFD6E7] shadow-inner relative text-left overflow-hidden flex flex-col justify-between"
            style={{
              backgroundImage:
                'radial-gradient(#FFD6E7 0.75px, transparent 0.75px), linear-gradient(to bottom, transparent 95%, rgba(255, 214, 231, 0.4) 100%)',
              backgroundSize: '16px 16px, 100% 28px',
            }}
          >
            {/* Page Content Animation Frame */}
            <AnimatePresence custom={direction} mode="wait">
              <motion.div
                key={activePage.id || currentPageIndex}
                custom={direction}
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="w-full h-full flex flex-col justify-between space-y-3"
              >
                <div>
                  {/* Page Subtitle / Header */}
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#FF9A9A] uppercase tracking-wider flex items-center gap-1">
                      <span>{activePage.illustrationEmoji || '🌸'}</span>
                      <span>{activePage.title || `Page ${currentPageIndex + 1}`}</span>
                    </span>
                    <span className="text-[10px] font-mono text-[#8B7368] font-bold">
                      {currentPageIndex + 1} / {pages.length}
                    </span>
                  </div>

                  {/* Letter Body Text */}
                  <p className="font-romantic text-lg sm:text-xl text-[#5C4341] leading-relaxed whitespace-pre-line select-text">
                    {activePage.content}
                  </p>
                </div>

                {/* Sender Signature on Final Page */}
                {currentPageIndex === pages.length - 1 && (
                  <div className="pt-2 text-right border-t border-[#FFD6E7]/60">
                    <p className="text-xs text-[#8B7368] italic font-medium">With all my love,</p>
                    <p className="text-xl sm:text-2xl font-romantic font-bold text-[#6D2E46] mt-0.5">
                      {letter.senderName || giftSettings?.senderName || 'Your Mendhak 🐸'}
                    </p>
                    {letter.dateStr && (
                      <p className="text-[10px] text-[#8B7368] font-mono mt-0.5">
                        {letter.dateStr}
                      </p>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* P.S. Note on Final Page or Below */}
          {currentPageIndex === pages.length - 1 && letter.psNote && (
            <motion.div
              className="p-3 rounded-xl bg-[#FFF3B0]/80 border border-[#FFD6E7] text-xs text-[#6D2E46] font-semibold text-left flex items-start gap-2 shadow-2xs mb-2"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span>{letter.psNote}</span>
            </motion.div>
          )}

          {/* Page Turn Navigation Controls */}
          <div className="mt-4 flex items-center justify-between pt-2 border-t border-[#FFD6E7]">
            <button
              onClick={handlePrevPage}
              disabled={currentPageIndex === 0}
              className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 transition-all cursor-pointer ${
                currentPageIndex === 0
                  ? 'opacity-40 cursor-not-allowed bg-gray-100 text-gray-400'
                  : 'bg-[#FFD6E7] hover:bg-[#FFB7D5] text-[#6D2E46] shadow-2xs active:scale-95'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous Page</span>
            </button>

            {/* Page Dot Indicator */}
            <div className="flex items-center gap-1.5">
              {pages.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setDirection(idx > currentPageIndex ? 'next' : 'prev');
                    audioSynth.playPageTurnSound();
                    setCurrentPageIndex(idx);
                  }}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === currentPageIndex ? 'w-5 bg-[#FF9A9A]' : 'w-2 bg-[#FFD6E7]'
                  }`}
                  title={`Go to Page ${idx + 1}`}
                />
              ))}
            </div>

            {currentPageIndex < pages.length - 1 ? (
              <button
                onClick={handleNextPage}
                className="px-3.5 py-1.5 rounded-full bg-[#FF9A9A] hover:bg-[#FF8282] text-white text-xs font-bold flex items-center gap-1 shadow-xs transition-transform active:scale-95 cursor-pointer"
              >
                <span>Next Page</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={handleHeartBurst}
                className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#FF9A9A] to-[#FF8282] hover:opacity-95 text-white text-xs font-bold flex items-center gap-1 shadow-md transition-transform active:scale-95 cursor-pointer animate-pulse"
              >
                <Heart className="w-3.5 h-3.5 fill-current" />
                <span>Send Love 💖</span>
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
