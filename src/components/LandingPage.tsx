import React, { useState, useRef, useMemo } from 'react';
import { motion } from 'motion/react';
import { Sparkles, Heart, Radio, Play, Shield } from 'lucide-react';
import { GiftSettings, RadioConfig } from '../types';
import { audioSynth } from '../utils/audioSynth';
import { MendhakFMIllustration } from './MendhakFMIllustration';
import vintageRadioImg from '../assets/images/vintage_love_radio_1785687408131.jpg';
import { useTimeTheme } from '../context/TimeThemeContext';

interface LandingPageProps {
  onStartListening: () => void;
  settings: GiftSettings;
  radioConfig: RadioConfig;
  onTriggerAdminLogin: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onStartListening,
  settings,
  radioConfig,
  onTriggerAdminLogin,
}) => {
  const lastTapRef = useRef<number>(0);
  const [imgError, setImgError] = useState<boolean>(false);
  const initialCover = radioConfig?.appearance?.radioArtworkUrl || '/assets/default-cover.png';
  const [currentCoverSrc, setCurrentCoverSrc] = useState<string>(initialCover);
  const { activePeriod, activeTheme } = useTimeTheme();

  const dynamicGreeting = useMemo(() => {
    const name = settings?.listenerName || 'my love';
    switch (activePeriod) {
      case 'morning':
        return `Good Morning, ${name} 🌅`;
      case 'afternoon':
        return `Good Afternoon, ${name} ☀️`;
      case 'evening':
        return `Good Evening, ${name} 🌇`;
      case 'night':
      default:
        return `Goodnight, ${name} 🌙`;
    }
  }, [activePeriod, settings?.listenerName]);

  const handleImageError = () => {
    if (currentCoverSrc !== '/assets/default-cover.png') {
      // Replace with local default-cover.png
      setCurrentCoverSrc('/assets/default-cover.png');
    } else if (vintageRadioImg && currentCoverSrc !== vintageRadioImg) {
      // Fallback to Vite bundled asset
      setCurrentCoverSrc(vintageRadioImg);
    } else {
      // Display styled Mendhak FM placeholder card instead of broken image
      setImgError(true);
    }
  };

  const handleFrogDoubleTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 450) {
      audioSynth.playChimeEffect();
      onTriggerAdminLogin();
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-8 text-center select-none z-10 overflow-hidden">
      {/* Soft Glow Background Aura */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] sm:w-[460px] h-[340px] sm:h-[460px] bg-gradient-to-tr from-[#FFD6E7]/60 via-[#FFF3B0]/50 to-[#FFD8C2]/60 rounded-full blur-3xl -z-10 animate-pulse pointer-events-none" />

      {/* Top Navigation Bar Header */}
      <div className="w-full max-w-sm sm:max-w-md mx-auto mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/70 backdrop-blur-md border border-white/90 text-xs font-bold text-[#6D2E46] shadow-xs">
          <Radio className="w-3.5 h-3.5 text-[#FF9A9A] animate-pulse" />
          <span>Mendhak FM 🐸</span>
        </div>

        <button
          onClick={onTriggerAdminLogin}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/80 hover:bg-white text-[#6D2E46] border border-[#FFD6E7] text-xs font-bold shadow-xs backdrop-blur-md transition-all active:scale-95 cursor-pointer"
          title="Open Admin Panel ⚙️"
        >
          <Shield className="w-3.5 h-3.5 text-[#FF9A9A]" />
          <span>Admin</span>
        </button>
      </div>

      {/* Main Glass Card Container */}
      <motion.div
        className="w-full max-w-sm sm:max-w-md mx-auto glass-panel rounded-3xl p-6 sm:p-8 flex flex-col items-center border border-white/80 shadow-2xl shadow-pink-200/50 relative overflow-hidden"
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 0.98, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Subtle Decorative Top Tag */}
        <motion.div
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFD6E7]/90 text-[#9C3D5A] text-xs font-bold tracking-wide mb-5 border border-white/90 shadow-xs"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Radio className="w-3.5 h-3.5 animate-pulse text-[#FF9A9A]" />
          <span>{dynamicGreeting}</span>
        </motion.div>

        {/* Vintage-Inspired Radio Illustration Container */}
        <motion.div
          className="relative w-56 h-56 sm:w-64 sm:h-64 my-2 flex items-center justify-center"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.4, duration: 0.7, type: 'spring', stiffness: 100 }}
        >
          {/* Animated Glowing Ring Around Radio */}
          <div className="absolute inset-0 rounded-3xl bg-gradient-to-tr from-[#FFD6E7] via-[#FFF3B0] to-[#D8F3DC] opacity-70 blur-md animate-glow" />

          {/* Vintage Radio Image */}
          <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-xl bg-[#FFF8EE] flex items-center justify-center p-1 group">
            {!imgError ? (
              <img
                src={currentCoverSrc}
                alt="Mendhak FM Vintage Radio"
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={handleImageError}
                className="w-full h-full object-cover rounded-xl transition-transform duration-700 group-hover:scale-105"
              />
            ) : (
              <MendhakFMIllustration className="w-full h-full rounded-xl" size="lg" />
            )}

            {/* Glowing Frequency Light Overlay */}
            <div className="absolute top-4 right-4 w-3.5 h-3.5 rounded-full bg-[#FF9A9A] shadow-[0_0_12px_#FF9A9A] animate-ping opacity-75" />
            <div className="absolute top-4 right-4 w-3.5 h-3.5 rounded-full bg-[#FF9A9A] border-2 border-white" />

            {/* Secret Double-Tap Frog Trigger for Admin */}
            <div
              onClick={handleFrogDoubleTap}
              onDoubleClick={handleFrogDoubleTap}
              className="absolute bottom-3 left-3 text-2xl filter drop-shadow animate-bounce cursor-pointer relative select-none"
              title="Mendhak 🐸"
            >
              🐸
            </div>

            <span className="absolute bottom-3 right-3 text-2xl filter drop-shadow animate-bounce delay-150">
              🐥
            </span>
          </div>
        </motion.div>

        {/* Main Title & Subtitle */}
        <motion.div
          className="mt-6 space-y-2 text-center"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <h1 className="text-4xl sm:text-5xl font-serif-love text-[#5A4A42] tracking-tight flex items-center justify-center gap-2 font-normal">
            <span>{radioConfig.stationName || 'Mendhak FM'}</span>
            <Sparkles className="w-6 h-6 text-[#FF9A9A] animate-spin-slow inline-block" />
          </h1>

          <p className="text-xs sm:text-sm font-bold text-[#8B7368] uppercase tracking-[3px]">
            {radioConfig.subtitle || 'A Private Love Broadcast'}
          </p>
        </motion.div>

        {/* Dedicated Message */}
        <motion.div
          className="mt-4 px-5 py-3 rounded-2xl bg-white/70 border border-[#FFD6E7] text-[#8B7368] text-base italic font-serif-love shadow-inner max-w-xs"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
        >
          "{settings.customHeader}"
        </motion.div>

        {/* Call to Action Button - Clean Minimalism Style */}
        <motion.button
          onClick={onStartListening}
          className="mt-7 btn-start w-full max-w-xs flex items-center justify-center gap-3 cursor-pointer group relative overflow-hidden"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          <div className="w-7 h-7 rounded-full bg-[#4A6D4D] text-white flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform">
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </div>
          <span>▶ Start Listening</span>
          <Heart className="w-4 h-4 text-[#FF9A9A] fill-current animate-pulse ml-auto" />
        </motion.button>

        {/* Simple Footer Tag */}
        <motion.div
          className="mt-6 flex items-center gap-2 text-xs text-[#9E8280] font-medium"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.8 }}
          transition={{ delay: 0.9 }}
        >
          <span>Soft pastel audio</span>
          <span>•</span>
          <span>No ads</span>
          <span>•</span>
          <span>Just for you</span>
        </motion.div>
      </motion.div>
    </div>
  );
};

