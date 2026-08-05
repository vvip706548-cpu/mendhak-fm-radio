import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shield } from 'lucide-react';
import { FloatingDecorations } from './components/FloatingDecorations';
import { FloatingParticles } from './components/FloatingParticles';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { MendhakAiAssistant } from './components/MendhakAiAssistant';
import { triggerHaptic } from './utils/haptics';
import { LandingPage } from './components/LandingPage';
import { RadioTuningScreen } from './components/RadioTuningScreen';
import { WelcomeBroadcastScreen } from './components/WelcomeBroadcastScreen';
import { RadioPlayer } from './components/RadioPlayer';
import { AdminLoginModal } from './components/AdminLoginModal';
import { AdminPanel } from './components/AdminPanel';
import { AdminUploadPage } from './components/AdminUploadPage';
import { AnimatedRadioBackground } from './components/AnimatedRadioBackground';
import { TimeThemeProvider, useTimeTheme } from './context/TimeThemeContext';
import { subscribeToLiveBroadcast, authenticateAdmin, subscribeToFirestoreSongs } from './lib/firebase';
import { runCriticalDataRecovery } from './utils/dataRecovery';
import {
  RADIO_STATIONS,
  DEFAULT_GIFT_SETTINGS,
  DEFAULT_EMOTIONAL_MESSAGES,
  DEFAULT_RJ_VOICES,
  DEFAULT_RADIO_CONFIG,
  DEFAULT_APPEARANCE_CONFIG,
} from './data/radioData';
import {
  GiftSettings,
  RadioStation,
  EmotionalMessageItem,
  RJVoiceClips,
  RadioConfig,
  AppearanceConfig,
} from './types';

function MainAppContent() {
  const [currentView, setCurrentView] = useState<'landing' | 'tuning' | 'welcome' | 'player'>('landing');
  const [isPwaBannerVisible, setIsPwaBannerVisible] = useState<boolean>(false);
  const { activeTheme } = useTimeTheme();

  // Gift Settings
  const [giftSettings, setGiftSettings] = useState<GiftSettings>(() => {
    const saved = localStorage.getItem('mendhak_fm_settings');
    return saved ? JSON.parse(saved) : DEFAULT_GIFT_SETTINGS;
  });

  // Radio Stations
  const [stations, setStations] = useState<RadioStation[]>(() => {
    const saved = localStorage.getItem('mendhak_fm_stations');
    return saved ? JSON.parse(saved) : RADIO_STATIONS;
  });

  // Messages
  const [messages, setMessages] = useState<EmotionalMessageItem[]>(() => {
    const saved = localStorage.getItem('mendhak_fm_messages');
    return saved ? JSON.parse(saved) : DEFAULT_EMOTIONAL_MESSAGES;
  });

  // RJ Voices
  const [rjVoices, setRjVoices] = useState<RJVoiceClips>(() => {
    const saved = localStorage.getItem('mendhak_fm_rj_voices');
    return saved ? JSON.parse(saved) : DEFAULT_RJ_VOICES;
  });

  // Radio Config
  const [radioConfig, setRadioConfig] = useState<RadioConfig>(() => {
    const saved = localStorage.getItem('mendhak_fm_config');
    return saved ? JSON.parse(saved) : DEFAULT_RADIO_CONFIG;
  });

  // Appearance Config
  const [appearanceConfig, setAppearanceConfig] = useState<AppearanceConfig>(() => {
    const saved = localStorage.getItem('mendhak_fm_appearance');
    return saved ? JSON.parse(saved) : DEFAULT_APPEARANCE_CONFIG;
  });

  // Admin Modals
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const [isAdminUploadOpen, setIsAdminUploadOpen] = useState(false);

  // Hash listener for direct mobile bookmark link /#upload
  useEffect(() => {
    const checkHash = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash === '#upload' || hash === '#admin-upload' || hash === '#admin') {
        setIsAdminUploadOpen(true);
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  // Perform automatic data recovery on mount and fetch saved custom playlist.json if available
  useEffect(() => {
    fetch('/api/playlist')
      .then((res) => res.json())
      .then((resData) => {
        if (resData.success && resData.data?.stations && resData.data.stations.length > 0) {
          setStations(resData.data.stations);
          localStorage.setItem('mendhak_fm_stations', JSON.stringify(resData.data.stations));
          if (resData.data.radioConfig) {
            setRadioConfig(resData.data.radioConfig);
            localStorage.setItem('mendhak_fm_config', JSON.stringify(resData.data.radioConfig));
          }
          if (resData.data.giftSettings) {
            setGiftSettings(resData.data.giftSettings);
            localStorage.setItem('mendhak_fm_settings', JSON.stringify(resData.data.giftSettings));
          }
        }
      })
      .catch(() => {});

    runCriticalDataRecovery(stations, (updated) => {
      setStations(updated);
      localStorage.setItem('mendhak_fm_stations', JSON.stringify(updated));
    }).catch((err) => {
      console.warn('Auto data recovery notice:', err);
    });
  }, []);

  // Subscribe to live broadcast from Firestore
  useEffect(() => {
    const unsubscribe = subscribeToLiveBroadcast((publishedData) => {
      if (publishedData.stations && publishedData.stations.length > 0) {
        setStations(publishedData.stations);
        localStorage.setItem('mendhak_fm_stations', JSON.stringify(publishedData.stations));
      }
      if (publishedData.messages) {
        setMessages(publishedData.messages);
        localStorage.setItem('mendhak_fm_messages', JSON.stringify(publishedData.messages));
      }
      if (publishedData.rjVoices) {
        setRjVoices(publishedData.rjVoices);
        localStorage.setItem('mendhak_fm_rj_voices', JSON.stringify(publishedData.rjVoices));
      }
      if (publishedData.radioConfig) {
        setRadioConfig(publishedData.radioConfig);
        localStorage.setItem('mendhak_fm_config', JSON.stringify(publishedData.radioConfig));
      }
      if (publishedData.appearanceConfig) {
        setAppearanceConfig(publishedData.appearanceConfig);
        localStorage.setItem('mendhak_fm_appearance', JSON.stringify(publishedData.appearanceConfig));
      }
      if (publishedData.giftSettings) {
        setGiftSettings(publishedData.giftSettings);
        localStorage.setItem('mendhak_fm_settings', JSON.stringify(publishedData.giftSettings));
      }
    });

    // Subscribe to Firestore "songs" collection for live song library updates
    const unsubSongs = subscribeToFirestoreSongs((firestoreSongs) => {
      if (firestoreSongs && firestoreSongs.length > 0) {
        setStations((prev) => {
          if (!prev || prev.length === 0) return prev;
          const updated = JSON.parse(JSON.stringify(prev)) as RadioStation[];
          if (updated[0]) {
            updated[0].playlist = firestoreSongs;
          }
          localStorage.setItem('mendhak_fm_stations', JSON.stringify(updated));
          return updated;
        });
      }
    });

    return () => {
      unsubscribe();
      unsubSongs();
    };
  }, []);

  const handleUpdateSettings = (newSettings: GiftSettings) => {
    setGiftSettings(newSettings);
    localStorage.setItem('mendhak_fm_settings', JSON.stringify(newSettings));
  };

  const handleSaveStations = (updated: RadioStation[]) => {
    setStations(updated);
    localStorage.setItem('mendhak_fm_stations', JSON.stringify(updated));
  };

  const handleSaveMessages = (updated: EmotionalMessageItem[]) => {
    setMessages(updated);
    localStorage.setItem('mendhak_fm_messages', JSON.stringify(updated));
  };

  const handleSaveRjVoices = (updated: RJVoiceClips) => {
    setRjVoices(updated);
    localStorage.setItem('mendhak_fm_rj_voices', JSON.stringify(updated));
  };

  const handleSaveRadioConfig = (updated: RadioConfig) => {
    setRadioConfig(updated);
    localStorage.setItem('mendhak_fm_config', JSON.stringify(updated));
  };

  const handleSaveAppearanceConfig = (updated: AppearanceConfig) => {
    setAppearanceConfig(updated);
    localStorage.setItem('mendhak_fm_appearance', JSON.stringify(updated));
  };

  return (
    <div
      className={`min-h-screen relative overflow-x-hidden transition-colors duration-1000 ${activeTheme.textColorClass} selection:bg-[#FFD6E7] selection:text-[#6D2E46]`}
    >
      {/* Dynamic Animated Radio Background (Time-based themes) */}
      <AnimatedRadioBackground
        opacity={activeTheme.period === 'night' ? 0.35 : 0.25}
        allowThemeSwitch={true}
      />

      {/* Top-Right Pastel Admin Button for screens without dedicated navigation header */}
      {(currentView === 'tuning' || currentView === 'welcome') && (
        <button
          onClick={() => setIsAdminLoginOpen(true)}
          className="fixed top-3 right-4 z-40 px-2.5 py-1 rounded-xl bg-white/80 dark:bg-slate-900/80 hover:bg-white text-[#6D2E46] dark:text-pink-200 border border-[#FFD6E7] dark:border-slate-700 text-xs font-bold shadow-2xs backdrop-blur-md flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          title="Open Admin Panel ⚙️"
        >
          <Shield className="w-3.5 h-3.5 text-[#FF9A9A]" />
          <span>Admin</span>
        </button>
      )}

      {/* Floating particles & decorations for atmosphere */}
      <FloatingDecorations />
      <FloatingParticles count={16} enabled={true} />

      {/* Offline Toast Indicator */}
      <OfflineIndicator />

      {/* PWA Install Banner */}
      <PWAInstallBanner onVisibilityChange={setIsPwaBannerVisible} />

      {/* Mendhak AI Floating Assistant & Chat Window */}
      <MendhakAiAssistant
        stations={stations}
        currentStation={stations[0]}
        giftSettings={giftSettings}
        isPwaBannerVisible={isPwaBannerVisible}
        onStartListening={() => setCurrentView('player')}
      />

      {/* Main Screen Transition Container */}
      <AnimatePresence mode="wait">
        {currentView === 'landing' && (
          <motion.div
            key="landing"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.4 }}
          >
            <LandingPage
              onStartListening={() => {
                triggerHaptic('medium');
                setCurrentView('tuning');
              }}
              settings={giftSettings}
              radioConfig={radioConfig}
              onTriggerAdminLogin={() => {
                triggerHaptic('light');
                setIsAdminLoginOpen(true);
              }}
            />
          </motion.div>
        )}

        {currentView === 'tuning' && (
          <motion.div
            key="tuning"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.5 }}
          >
            <RadioTuningScreen
              onTuningComplete={() => setCurrentView('welcome')}
            />
          </motion.div>
        )}

        {currentView === 'welcome' && (
          <motion.div
            key="welcome"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.5 }}
          >
            <WelcomeBroadcastScreen
              onWelcomeComplete={() => setCurrentView('player')}
              listenerName={giftSettings.listenerName}
            />
          </motion.div>
        )}

        {currentView === 'player' && (
          <motion.div
            key="player"
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            <RadioPlayer
              settings={giftSettings}
              onUpdateSettings={handleUpdateSettings}
              onBackToLanding={() => setCurrentView('landing')}
              stations={stations}
              messages={messages}
              rjVoices={rjVoices}
              radioConfig={radioConfig}
              onTriggerAdminLogin={() => setIsAdminLoginOpen(true)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Secret Admin Login Challenge */}
      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        onClose={() => setIsAdminLoginOpen(false)}
        onSuccess={async () => {
          await authenticateAdmin();
          setIsAdminLoginOpen(false);
          setIsAdminPanelOpen(true);
        }}
        adminPassword={radioConfig.adminPassword}
      />

      {/* Admin Panel */}
      <AdminPanel
        isOpen={isAdminPanelOpen}
        onClose={() => setIsAdminPanelOpen(false)}
        stations={stations}
        onSaveStations={handleSaveStations}
        messages={messages}
        onSaveMessages={handleSaveMessages}
        rjVoices={rjVoices}
        onSaveRjVoices={handleSaveRjVoices}
        radioConfig={radioConfig}
        onSaveRadioConfig={handleSaveRadioConfig}
        appearanceConfig={appearanceConfig}
        onSaveAppearanceConfig={handleSaveAppearanceConfig}
        giftSettings={giftSettings}
        onSaveGiftSettings={handleUpdateSettings}
      />

      {/* Standalone Mobile Admin Upload Page */}
      <AdminUploadPage
        isOpen={isAdminUploadOpen}
        onClose={() => {
          setIsAdminUploadOpen(false);
          if (window.location.hash.includes('upload')) {
            history.pushState('', document.title, window.location.pathname + window.location.search);
          }
        }}
        stations={stations}
        onSaveStations={handleSaveStations}
        radioConfig={radioConfig}
      />
    </div>
  );
}

export default function App() {
  return (
    <TimeThemeProvider>
      <MainAppContent />
    </TimeThemeProvider>
  );
}

