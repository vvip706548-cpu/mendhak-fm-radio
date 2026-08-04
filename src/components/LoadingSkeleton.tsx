import React from 'react';
import { motion } from 'motion/react';

export const RadioPlayerSkeleton: React.FC = () => {
  return (
    <div className="w-full max-w-xl mx-auto p-4 sm:p-6 rounded-3xl bg-white/60 backdrop-blur-xl border-2 border-white/80 shadow-xl space-y-6 animate-pulse">
      {/* Top Header Skeleton */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-pink-200/60" />
          <div className="space-y-2">
            <div className="w-32 h-4 rounded-lg bg-pink-200/70" />
            <div className="w-20 h-3 rounded-lg bg-pink-100/80" />
          </div>
        </div>
        <div className="w-24 h-8 rounded-xl bg-pink-200/50" />
      </div>

      {/* Cassette Center Skeleton */}
      <div className="w-full h-48 sm:h-56 rounded-2xl bg-gradient-to-r from-pink-100/70 via-amber-100/50 to-pink-100/70 border-2 border-white/90 shadow-inner flex flex-col items-center justify-center space-y-4">
        <div className="w-24 h-24 rounded-full border-4 border-pink-200/60 flex items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-pink-200/70" />
        </div>
        <div className="w-40 h-4 rounded-lg bg-pink-200/60" />
      </div>

      {/* Audio Waveform Visualizer Skeleton */}
      <div className="flex items-center justify-center gap-1.5 h-12">
        {Array.from({ length: 18 }).map((_, i) => (
          <motion.div
            key={i}
            className="w-1.5 bg-pink-200/70 rounded-full"
            animate={{ height: ['20%', '80%', '20%'] }}
            transition={{
              duration: 1 + (i % 3) * 0.3,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
      </div>

      {/* Controls Skeleton */}
      <div className="flex items-center justify-center gap-4">
        <div className="w-10 h-10 rounded-full bg-pink-200/60" />
        <div className="w-16 h-16 rounded-full bg-pink-300/70" />
        <div className="w-10 h-10 rounded-full bg-pink-200/60" />
      </div>
    </div>
  );
};
