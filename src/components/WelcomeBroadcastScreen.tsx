import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Heart, Sparkles, ChevronRight, Volume2 } from 'lucide-react';
import { audioSynth } from '../utils/audioSynth';
import { useTimeTheme } from '../context/TimeThemeContext';

interface WelcomeBroadcastScreenProps {
  onWelcomeComplete: () => void;
  listenerName?: string;
}

export const WelcomeBroadcastScreen: React.FC<WelcomeBroadcastScreenProps> = ({
  onWelcomeComplete,
  listenerName = 'my love',
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const { activePeriod, activeTheme } = useTimeTheme();

  const dynamicGreeting = useMemo(() => {
    switch (activePeriod) {
      case 'morning':
        return `Good Morning, ${listenerName} 🌅💛`;
      case 'afternoon':
        return `Good Afternoon, ${listenerName} ☀️💛`;
      case 'evening':
        return `Good Evening, ${listenerName} 🌇💛`;
      case 'night':
      default:
        return `Goodnight, ${listenerName} 🌙💛`;
    }
  }, [activePeriod, listenerName]);

  const welcomeSentences = useMemo(() => {
    return [
      dynamicGreeting,
      "Welcome to your private radio.",
      "This isn't just music.",
      "Every song here was chosen especially for you.",
      "Every pause holds a memory.",
      "Every lyric says something I couldn't always express.",
      "Take a deep breath...",
      "Smile...",
      "Enjoy your private broadcast."
    ];
  }, [dynamicGreeting]);

  useEffect(() => {
    // Play a gentle chime tone for each sentence
    audioSynth.playChimeEffect();

    const timer = setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev < welcomeSentences.length - 1) {
          audioSynth.playChimeEffect();
          return prev + 1;
        } else {
          clearInterval(timer);
          // Wait 2.5 seconds after last sentence before entering radio player
          setTimeout(() => {
            onWelcomeComplete();
          }, 2500);
          return prev;
        }
      });
    }, 3200);

    return () => clearInterval(timer);
  }, [onWelcomeComplete, welcomeSentences.length]);

  const handleNext = () => {
    if (currentIndex < welcomeSentences.length - 1) {
      audioSynth.playChimeEffect();
      setCurrentIndex((prev) => prev + 1);
    } else {
      onWelcomeComplete();
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-8 text-center select-none z-10 overflow-hidden">
      {/* Soft Glow Background Aura */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] sm:w-[460px] h-[340px] sm:h-[460px] bg-gradient-to-tr from-[#FFD6E7]/80 via-[#FFF3B0]/70 to-[#D8F3DC]/80 rounded-full blur-3xl -z-10 animate-pulse" />

      {/* Main Glass Panel */}
      <motion.div
        className="w-full max-w-sm sm:max-w-md glass-panel rounded-3xl p-8 sm:p-10 flex flex-col items-center border border-white/90 shadow-2xl relative overflow-hidden min-h-[380px] justify-between"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.6 }}
      >
        {/* Top Radio Badge with Time Theme Icon */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/80 border border-[#FFD6E7] shadow-xs">
          <span className="text-sm">{activeTheme.icon}</span>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#8B7368]">
            {activeTheme.label} Broadcast ({currentIndex + 1}/{welcomeSentences.length})
          </span>
        </div>

        {/* Sentence Text Display with Smooth Fade Animations */}
        <div className="my-auto py-6 px-2 w-full flex items-center justify-center min-h-[140px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentIndex}
              initial={{ opacity: 0, y: 15, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -15, scale: 0.97 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="text-center"
            >
              <p className="text-2xl sm:text-3xl font-serif-love text-[#5A4A42] leading-relaxed font-normal drop-shadow-xs">
                {welcomeSentences[currentIndex]}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Progress Bar & Manual Next Control */}
        <div className="w-full space-y-4">
          {/* Sentence Progress Dots */}
          <div className="flex justify-center items-center gap-1.5">
            {welcomeSentences.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all duration-500 ${
                  i === currentIndex
                    ? 'w-6 bg-[#FF9A9A]'
                    : i < currentIndex
                    ? 'w-2 bg-[#FFD6E7]'
                    : 'w-2 bg-white/60'
                }`}
              />
            ))}
          </div>

          <button
            onClick={handleNext}
            className="w-full py-3 px-5 rounded-2xl bg-white/80 hover:bg-white border border-[#FFD6E7] text-xs font-bold text-[#6D2E46] flex items-center justify-center gap-2 shadow-xs transition-transform active:scale-95 cursor-pointer"
          >
            <span>
              {currentIndex === welcomeSentences.length - 1
                ? 'Open Love Radio 📻'
                : 'Next Message 💖'}
            </span>
            <ChevronRight className="w-4 h-4 text-[#FF9A9A]" />
          </button>
        </div>
      </motion.div>
    </div>
  );
};
