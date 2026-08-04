import React, { createContext, useContext, useState, useEffect } from 'react';

export type TimePeriod = 'morning' | 'afternoon' | 'evening' | 'night';
export type TimeThemeMode = 'auto' | TimePeriod;

export interface TimeThemeDetails {
  period: TimePeriod;
  label: string;
  description: string;
  gradientClass: string;
  canvasTheme: 'sunlight' | 'clouds' | 'fireflies' | 'moonlight';
  icon: string;
  accentColor: string;
  textColorClass: string;
  glassCardClass: string;
  timeRangeLabel: string;
}

export function getCurrentTimePeriod(): TimePeriod {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}

export const TIME_THEME_DETAILS: Record<TimePeriod, TimeThemeDetails> = {
  morning: {
    period: 'morning',
    label: 'Morning Sky',
    description: 'Soft yellow sky',
    gradientClass: 'bg-gradient-to-br from-[#FFFDE7] via-[#FFF59D] to-[#FEF08A]',
    canvasTheme: 'sunlight',
    icon: '🌅',
    accentColor: '#F59E0B',
    textColorClass: 'text-[#4A3E3D]',
    glassCardClass: 'bg-white/80 border-white/90 text-[#4A3E3D]',
    timeRangeLabel: '5:00 AM - 12:00 PM',
  },
  afternoon: {
    period: 'afternoon',
    label: 'Afternoon Warmth',
    description: 'Warm cream',
    gradientClass: 'bg-gradient-to-br from-[#FFF8EE] via-[#FAF0CA] to-[#FFF3E0]',
    canvasTheme: 'clouds',
    icon: '☀️',
    accentColor: '#FF9A9A',
    textColorClass: 'text-[#4A3E3D]',
    glassCardClass: 'bg-white/80 border-white/90 text-[#4A3E3D]',
    timeRangeLabel: '12:00 PM - 5:00 PM',
  },
  evening: {
    period: 'evening',
    label: 'Golden Evening',
    description: 'Golden orange',
    gradientClass: 'bg-gradient-to-br from-[#FFEDD5] via-[#FED7AA] to-[#FDBA74]',
    canvasTheme: 'fireflies',
    icon: '🌇',
    accentColor: '#EA580C',
    textColorClass: 'text-[#4A3E3D]',
    glassCardClass: 'bg-white/85 border-white/90 text-[#4A3E3D]',
    timeRangeLabel: '5:00 PM - 8:00 PM',
  },
  night: {
    period: 'night',
    label: 'Starlight Night',
    description: 'Dark pastel blue with stars',
    gradientClass: 'bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#2D3748]',
    canvasTheme: 'moonlight',
    icon: '🌙',
    accentColor: '#818CF8',
    textColorClass: 'text-slate-100',
    glassCardClass: 'bg-slate-900/80 border-slate-700/60 text-slate-100 shadow-2xl',
    timeRangeLabel: '8:00 PM - 5:00 AM',
  },
};

interface TimeThemeContextType {
  mode: TimeThemeMode;
  setMode: (mode: TimeThemeMode) => void;
  activePeriod: TimePeriod;
  activeTheme: TimeThemeDetails;
  isAuto: boolean;
}

const TimeThemeContext = createContext<TimeThemeContextType | undefined>(undefined);

export const TimeThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<TimeThemeMode>(() => {
    const saved = localStorage.getItem('mendhak_fm_time_mode');
    return (saved as TimeThemeMode) || 'auto';
  });

  const [currentPeriod, setCurrentPeriod] = useState<TimePeriod>(getCurrentTimePeriod);

  useEffect(() => {
    localStorage.setItem('mendhak_fm_time_mode', mode);
  }, [mode]);

  // Periodic check for automatic time transition
  useEffect(() => {
    const checkPeriod = () => {
      const p = getCurrentTimePeriod();
      setCurrentPeriod(p);
    };

    checkPeriod();
    const interval = setInterval(checkPeriod, 30000); // Check every 30s
    return () => clearInterval(interval);
  }, []);

  const activePeriod: TimePeriod = mode === 'auto' ? currentPeriod : mode;
  const activeTheme = TIME_THEME_DETAILS[activePeriod];

  return (
    <TimeThemeContext.Provider
      value={{
        mode,
        setMode,
        activePeriod,
        activeTheme,
        isAuto: mode === 'auto',
      }}
    >
      {children}
    </TimeThemeContext.Provider>
  );
};

export const useTimeTheme = () => {
  const ctx = useContext(TimeThemeContext);
  if (!ctx) {
    // Fallback if rendered outside provider
    const period = getCurrentTimePeriod();
    return {
      mode: 'auto' as TimeThemeMode,
      setMode: () => {},
      activePeriod: period,
      activeTheme: TIME_THEME_DETAILS[period],
      isAuto: true,
    };
  }
  return ctx;
};
