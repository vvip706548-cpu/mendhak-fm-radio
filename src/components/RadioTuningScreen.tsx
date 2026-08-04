import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Radio, Sparkles } from 'lucide-react';
import { audioSynth } from '../utils/audioSynth';

interface RadioTuningScreenProps {
  onTuningComplete: () => void;
}

export const RadioTuningScreen: React.FC<RadioTuningScreenProps> = ({ onTuningComplete }) => {
  const [dialPos, setDialPos] = useState(10);

  useEffect(() => {
    // Play 0.8 second radio tuning sound ONCE when connecting
    audioSynth.playRadioTuningSound(800);

    // Animate tuning needle across dial
    const interval = setInterval(() => {
      setDialPos((prev) => (prev >= 90 ? 10 : prev + 15));
    }, 250);

    // After 1.6 seconds (0.8s tuning sound + 0.8s complete silence), transition to Welcome Voice
    const timer = setTimeout(() => {
      onTuningComplete();
    }, 1600);

    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [onTuningComplete]);

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-8 text-center select-none z-10 overflow-hidden">
      {/* Soft Glow Background Aura */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] sm:w-[420px] h-[320px] sm:h-[420px] bg-gradient-to-tr from-[#FFD6E7]/70 via-[#FFF3B0]/60 to-[#D8F3DC]/70 rounded-full blur-3xl -z-10 animate-pulse" />

      <motion.div
        className="w-full max-w-sm sm:max-w-md glass-panel rounded-3xl p-8 flex flex-col items-center border border-white/90 shadow-2xl relative overflow-hidden"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.5 }}
      >
        {/* Animated Radio Dial Icon */}
        <div className="relative w-24 h-24 mb-6 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-[#FFD6E7]/80 animate-ping opacity-50" />
          <div className="w-20 h-20 rounded-2xl bg-white/90 border-2 border-[#FF9A9A] shadow-md flex flex-col items-center justify-center relative">
            <Radio className="w-10 h-10 text-[#FF9A9A] animate-bounce" />
            <Sparkles className="w-4 h-4 text-[#FFF3B0] absolute top-2 right-2 animate-spin-slow" />
          </div>
        </div>

        {/* Vintage Dial Scanner Graphic */}
        <div className="w-full max-w-xs bg-white/80 rounded-2xl p-3 border border-[#FFD6E7] mb-6 shadow-inner relative">
          <div className="flex justify-between text-[10px] font-bold text-[#8B7368] mb-1 px-2 font-mono">
            <span>88.5</span>
            <span>94.3</span>
            <span>98.7</span>
            <span>101.2</span>
            <span>107.9</span>
          </div>

          {/* Dial Ruler ticks */}
          <div className="w-full h-3 border-b-2 border-[#FFD6E7] flex justify-between px-1">
            {Array.from({ length: 21 }).map((_, i) => (
              <div
                key={i}
                className={`w-0.5 bg-[#FF9A9A]/60 ${i % 5 === 0 ? 'h-3' : 'h-1.5'}`}
              />
            ))}
          </div>

          {/* Animated Needle */}
          <motion.div
            className="absolute top-2 bottom-2 w-1 bg-[#FF9A9A] rounded-full shadow-[0_0_8px_#FF9A9A]"
            animate={{ left: `${dialPos}%` }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          />
        </div>

        {/* Status Text */}
        <motion.div
          className="space-y-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          <h2 className="text-xl sm:text-2xl font-bold font-serif-love text-[#5A4A42] flex items-center justify-center gap-2">
            <span>📻 Connecting to Mendhak FM...</span>
          </h2>
          <p className="text-xs sm:text-sm font-semibold text-[#8B7368] tracking-wide animate-pulse">
            Searching for your private broadcast...
          </p>
        </motion.div>

        {/* Floating Frog and Chick Badges */}
        <div className="mt-8 flex items-center justify-center gap-4 text-2xl">
          <span className="animate-bounce">🐸</span>
          <span className="text-xs text-[#FF9A9A] font-bold uppercase tracking-widest">Tuning In</span>
          <span className="animate-bounce delay-150">🐥</span>
        </div>
      </motion.div>
    </div>
  );
};
