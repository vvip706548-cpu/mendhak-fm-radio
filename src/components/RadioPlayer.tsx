import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Volume2,
  VolumeX,
  Radio,
  Heart,
  Mail,
  Camera,
  Sparkles,
  Send,
  MessageCircle,
  RotateCcw,
  X,
  Shield,
  Shuffle,
  Repeat,
  Repeat1,
  ListMusic,
  Disc,
  Music2,
  Clock,
  Upload,
  Check
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AnimatedRadioBackground } from './AnimatedRadioBackground';
import {
  RadioStation,
  Track,
  GiftSettings,
  EmotionalMessageItem,
  RJVoiceClips,
  RadioConfig
} from '../types';
import { audioSynth } from '../utils/audioSynth';
import { getAudioBlobUrl } from '../utils/audioStorage';
import { submitSongRequest } from '../lib/firebase';
import { SecretLettersModal } from './SecretLettersModal';
import { MemoryScrapbookModal } from './MemoryScrapbookModal';
import { LoveLetterModal } from './LoveLetterModal';
import { MendhakFMIllustration } from './MendhakFMIllustration';
import { HiddenNotesFeature } from './HiddenNotesFeature';

interface RadioPlayerProps {
  settings: GiftSettings;
  onUpdateSettings: (newSettings: GiftSettings) => void;
  onBackToLanding: () => void;
  stations: RadioStation[];
  messages: EmotionalMessageItem[];
  rjVoices: RJVoiceClips;
  radioConfig: RadioConfig;
  onTriggerAdminLogin: () => void;
}

export const RadioPlayer: React.FC<RadioPlayerProps> = ({
  settings,
  onUpdateSettings,
  onBackToLanding,
  stations,
  messages,
  rjVoices,
  radioConfig,
  onTriggerAdminLogin,
}) => {
  const [currentStationIndex, setCurrentStationIndex] = useState(0);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [trackProgress, setTrackProgress] = useState(0); // Elapsed seconds
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('all');
  const [isPlaylistDrawerOpen, setIsPlaylistDrawerOpen] = useState(false);

  // Interstitial Between-Songs Emotional Message Card
  const [showEmotionalCard, setShowEmotionalCard] = useState(false);
  const [emotionalCardIndex, setEmotionalCardIndex] = useState(0);
  const [typingText, setTypingText] = useState('');

  // Modals for Listener
  const [isSecretLetterOpen, setIsSecretLetterOpen] = useState(false);
  const [isLoveLetterOpen, setIsLoveLetterOpen] = useState(false);
  const [isScrapbookOpen, setIsScrapbookOpen] = useState(false);

  // Song Request State
  const [requestSongTitle, setRequestSongTitle] = useState('');
  const [requestArtistName, setRequestArtistName] = useState('');
  const [requestListenerName, setRequestListenerName] = useState('');
  const [requestDedication, setRequestDedication] = useState('');
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [requestSuccessNotice, setRequestSuccessNotice] = useState<string | null>(null);
  const [isRequestSuccessAnimating, setIsRequestSuccessAnimating] = useState(false);

  const handleSubmitSongRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestSongTitle.trim() || !requestArtistName.trim()) {
      alert('Please enter both song title and artist name.');
      return;
    }

    setIsSubmittingRequest(true);
    try {
      await submitSongRequest({
        title: requestSongTitle.trim(),
        artist: requestArtistName.trim(),
        listenerName: requestListenerName.trim() || settings?.listenerName || 'Listener',
        dedication: requestDedication.trim(),
      });

      audioSynth.playChimeEffect();
      confetti({
        particleCount: 40,
        spread: 70,
        colors: ['#FF9A9A', '#FFD6E7', '#FFF3B0', '#34D399'],
      });

      setIsRequestSuccessAnimating(true);
      setRequestSuccessNotice(`✓ Song request for "${requestSongTitle.trim()}" sent to Mendhak FM! 📻✨`);
      setRequestSongTitle('');
      setRequestArtistName('');
      setRequestDedication('');

      setTimeout(() => {
        setIsRequestSuccessAnimating(false);
      }, 4000);

      setTimeout(() => {
        setRequestSuccessNotice(null);
      }, 5000);
    } catch (err) {
      console.error('Request submit error:', err);
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  // Audio References
  const customAudioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const rjAudioRef = useRef<HTMLAudioElement | null>(null);

  // Broadcast & Host State
  const [showIntroVoice, setShowIntroVoice] = useState(true);
  const [introSubtitleIndex, setIntroSubtitleIndex] = useState(0);
  const [introSubtitlesList, setIntroSubtitlesList] = useState<string[]>([]);
  const [isEndingBroadcast, setIsEndingBroadcast] = useState(false);
  const [isOnAir, setIsOnAir] = useState(true);

  // Active Interlude metadata for subtitles
  const [activeInterludeData, setActiveInterludeData] = useState<{
    title: string;
    quote: string;
    subtext: string;
  }>({
    title: 'Broadcast Interlude 🌸',
    quote: 'In every pause between notes, I am sending you a warm, quiet hug.',
    subtext: 'Transitioning to the next melody...'
  });

  const interludeTimerRef = useRef<NodeJS.Timeout | null>(null);

  const DEFAULT_INTRO_SUBTITLES = [
    "Hello Mendhak... 🐸💛",
    "Welcome to your private radio.",
    "This isn't just music.",
    "Every song was chosen with love.",
    "Take a deep breath...",
    "Smile...",
    "Enjoy your broadcast."
  ];

  // Keep RJ Voice Volume in sync with master volume control
  useEffect(() => {
    const effectiveVol = isMuted ? 0 : volume;
    if (rjAudioRef.current) {
      rjAudioRef.current.volume = effectiveVol;
    }
  }, [volume, isMuted]);

  // Play Intro Voice & Subtitle Sync on Mount
  useEffect(() => {
    if (!showIntroVoice) return;
    let isCancelled = false;

    // Subtitles list setup
    const sentences = (rjVoices?.introTranscript && rjVoices.introTranscript.trim().length > 0)
      ? rjVoices.introTranscript.split(/(?<=[.!?])\s+/).filter(Boolean)
      : (radioConfig?.welcomeSentences && radioConfig.welcomeSentences.length > 0)
      ? radioConfig.welcomeSentences
      : DEFAULT_INTRO_SUBTITLES;

    setIntroSubtitlesList(sentences);
    setIntroSubtitleIndex(0);

    const startIntroAudio = async () => {
      let resolvedUrl: string | null = null;
      if (rjVoices?.introAudioUrl) {
        resolvedUrl = await getAudioBlobUrl(rjVoices.introAudioUrl);
      }

      if (isCancelled) return;

      if (resolvedUrl) {
        if (!rjAudioRef.current) rjAudioRef.current = new Audio();
        rjAudioRef.current.src = resolvedUrl;
        rjAudioRef.current.volume = isMuted ? 0 : volume;
        rjAudioRef.current.play().catch((e) => console.log('Intro voice audio play note:', e));

        rjAudioRef.current.onended = () => {
          if (!isCancelled) {
            setShowIntroVoice(false);
            setIsPlaying(true);
          }
        };
      } else {
        audioSynth.playChimeEffect();
      }
    };

    startIntroAudio();

    const interval = setInterval(() => {
      setIntroSubtitleIndex((prev) => {
        if (prev < sentences.length - 1) {
          return prev + 1;
        } else {
          if (!rjVoices?.introAudioUrl) {
            clearInterval(interval);
            setTimeout(() => {
              if (!isCancelled) {
                setShowIntroVoice(false);
                setIsPlaying(true);
              }
            }, 1800);
          }
          return prev;
        }
      });
    }, 2200);

    return () => {
      isCancelled = true;
      clearInterval(interval);
      if (rjAudioRef.current) {
        rjAudioRef.current.onended = null;
      }
    };
  }, [showIntroVoice, rjVoices]);

  // Secret double tap trigger for developer login
  const lastBadgeTapRef = useRef<number>(0);

  const handleBadgeDoubleTap = () => {
    const now = Date.now();
    if (now - lastBadgeTapRef.current < 450) {
      audioSynth.playChimeEffect();
      onTriggerAdminLogin();
      lastBadgeTapRef.current = 0;
    } else {
      lastBadgeTapRef.current = now;
    }
  };

  // Love Whispers
  const [loveWhispers, setLoveWhispers] = useState<string[]>(() => {
    const saved = localStorage.getItem('mendhak_love_whispers');
    return saved ? JSON.parse(saved) : [
      'Sending a big hug back to Mendhak! 🐸❤️',
      'This is the sweetest radio ever! 🐥✨'
    ];
  });
  const [newWhisperText, setNewWhisperText] = useState('');
  const [isWhisperSent, setIsWhisperSent] = useState(false);

  const activeStation = stations[currentStationIndex] || stations[0];
  const fullPlaylist = activeStation?.playlist || [];

  // Auto Play Event Listener for Mendhak AI Assistant
  useEffect(() => {
    const handlePlayTrackEvent = (e: Event) => {
      const customEvent = e as CustomEvent;
      const query = customEvent.detail?.query || customEvent.detail?.trackId || customEvent.detail?.songTitle;
      if (!query) return;

      const lowerQuery = String(query).toLowerCase();
      
      // Search across all stations for a matching song
      for (let sIdx = 0; sIdx < stations.length; sIdx++) {
        const st = stations[sIdx];
        const pl = st.playlist || [];
        const tIdx = pl.findIndex(
          (t) =>
            t.id === query ||
            t.title.toLowerCase().includes(lowerQuery) ||
            lowerQuery.includes(t.title.toLowerCase()) ||
            t.artist.toLowerCase().includes(lowerQuery)
        );
        if (tIdx !== -1) {
          console.log(`[Mendhak FM Player] Auto-playing requested track: "${pl[tIdx].title}" on station ${st.name}`);
          setCurrentStationIndex(sIdx);
          setCurrentTrackIndex(tIdx);
          setShowIntroVoice(false);
          setIsPlaying(true);
          audioSynth.playChimeEffect();
          confetti({ particleCount: 35, spread: 65, colors: ['#FF9A9A', '#FFD6E7', '#FFF3B0'] });
          break;
        }
      }
    };

    window.addEventListener('mendhak_play_track', handlePlayTrackEvent);
    return () => window.removeEventListener('mendhak_play_track', handlePlayTrackEvent);
  }, [stations]);
  
  // Filter playlist to ONLY songs with audioUrl (uploaded MP3 songs)
  const playlist = fullPlaylist.filter((track) => track.audioUrl && track.audioUrl.length > 0);
  const hasUploadedSongs = playlist.length > 0;

  const activeTrack = hasUploadedSongs
    ? playlist[currentTrackIndex % playlist.length]
    : null;

  // Resolved audio URL (handling IndexedDB or Data URL or Remote URL)
  const [resolvedAudioUrl, setResolvedAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (activeTrack?.audioUrl) {
      getAudioBlobUrl(activeTrack.audioUrl).then((url) => {
        if (isMounted) setResolvedAudioUrl(url);
      });
    } else {
      setResolvedAudioUrl(null);
    }
    return () => {
      isMounted = false;
    };
  }, [activeTrack?.audioUrl]);

  // Helper to parse "3:45" to total seconds
  const getTrackDurationSeconds = (durationStr: string): number => {
    const parts = (durationStr || '3:30').split(':');
    if (parts.length === 2) {
      return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    }
    return 210;
  };

  const totalDurationSeconds = activeTrack ? getTrackDurationSeconds(activeTrack.duration) : 210;

  // Format seconds into "M:SS"
  const formatTime = (secs: number): string => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // State for Live Radio Host / Interstitial break
  const [isHostSpeaking, setIsHostSpeaking] = useState(false);
  const [isAutoTuning, setIsAutoTuning] = useState(false);

  // Preload next track URL for seamless playback
  useEffect(() => {
    if (playlist.length <= 1) return;
    const nextIdx = (currentTrackIndex + 1) % playlist.length;
    const nextTrack = playlist[nextIdx];
    if (nextTrack?.audioUrl) {
      getAudioBlobUrl(nextTrack.audioUrl).then((url) => {
        if (url && url !== nextTrack.audioUrl) {
          if (!preloadAudioRef.current) preloadAudioRef.current = new Audio();
          preloadAudioRef.current.src = url;
          preloadAudioRef.current.preload = 'auto';
        }
      });
    }
  }, [currentTrackIndex, playlist]);

  // Audio Playback Sync Effect (Strict Clean Audio - Zero Synthesizer Demo Audio Fallback)
  useEffect(() => {
    if (!customAudioRef.current) {
      customAudioRef.current = new Audio();
    }

    const effectiveVol = isMuted ? 0 : volume;

    if (resolvedAudioUrl) {
      audioSynth.stop(); // Clean stop of synth
      if (customAudioRef.current.src !== resolvedAudioUrl) {
        customAudioRef.current.src = resolvedAudioUrl;
        customAudioRef.current.currentTime = trackProgress;
      }
      customAudioRef.current.volume = effectiveVol;
      if (isPlaying && !isHostSpeaking && !isAutoTuning && !showEmotionalCard && !showIntroVoice && !isEndingBroadcast) {
        customAudioRef.current.play().catch((e) => console.log('Audio play error:', e));
      } else {
        customAudioRef.current.pause();
      }
    } else {
      if (customAudioRef.current) {
        customAudioRef.current.pause();
      }
      audioSynth.stop(); // Stop completely if no uploaded track exists
    }
  }, [resolvedAudioUrl, isPlaying, volume, isMuted, isHostSpeaking, isAutoTuning, showEmotionalCard, showIntroVoice, isEndingBroadcast]);

  // Handle Track Completion and Auto-Play / Crossfade
  const handleNextTrack = (userInitiated = false) => {
    audioSynth.playTuningClick();

    if (!userInitiated && repeatMode === 'one') {
      setTrackProgress(0);
      if (customAudioRef.current) customAudioRef.current.currentTime = 0;
      return;
    }

    let nextIndex: number;
    if (isShuffle && playlist.length > 1) {
      nextIndex = Math.floor(Math.random() * playlist.length);
      if (nextIndex === currentTrackIndex) {
        nextIndex = (currentTrackIndex + 1) % playlist.length;
      }
    } else {
      nextIndex = (currentTrackIndex + 1) % playlist.length;
    }

    setCurrentTrackIndex(nextIndex);
    setTrackProgress(0);

    if (customAudioRef.current) {
      customAudioRef.current.currentTime = 0;
    }
  };

  const handlePrevTrack = () => {
    audioSynth.playTuningClick();
    const prevIndex = (currentTrackIndex - 1 + playlist.length) % playlist.length;
    setCurrentTrackIndex(prevIndex);
    setTrackProgress(0);
    if (customAudioRef.current) {
      customAudioRef.current.currentTime = 0;
    }
  };

  // Track Progress Timer & Auto-Play / Crossfade Trigger
  useEffect(() => {
    let timer: number;
    if (isPlaying && !isHostSpeaking && !isAutoTuning && !showEmotionalCard && !showIntroVoice && !isEndingBroadcast) {
      timer = window.setInterval(() => {
        setTrackProgress((prev) => {
          // Crossfade: smoothly fade out volume during last 2 seconds
          if (totalDurationSeconds - prev <= 2 && totalDurationSeconds > 3) {
            const currentVol = isMuted ? 0 : volume;
            const fadeFactor = Math.max(0, (totalDurationSeconds - prev) / 2);
            if (customAudioRef.current) {
              customAudioRef.current.volume = currentVol * fadeFactor;
            }
          }

          if (prev >= totalDurationSeconds) {
            // Song ended -> Check if playlist complete or trigger interlude
            triggerSongEndInterlude();
            return 0;
          }
          // Increment total listening seconds in localStorage
          try {
            const currentListened = parseInt(localStorage.getItem('mendhak_total_listening_seconds') || '8420', 10);
            localStorage.setItem('mendhak_total_listening_seconds', (currentListened + 1).toString());
          } catch {
            // ignore storage errors
          }
          return prev + 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isPlaying, isHostSpeaking, isAutoTuning, showEmotionalCard, showIntroVoice, isEndingBroadcast, totalDurationSeconds, volume, isMuted]);

  // Trigger Ending Broadcast Sequence
  const triggerEndingBroadcast = () => {
    setIsPlaying(false);
    setIsOnAir(false);
    setIsEndingBroadcast(true);

    if (customAudioRef.current) {
      customAudioRef.current.pause();
    }

    const finishEnding = () => {
      if (rjAudioRef.current) {
        rjAudioRef.current.onended = null;
        rjAudioRef.current.pause();
      }
      onBackToLanding();
    };

    if (rjVoices?.endingAudioUrl) {
      getAudioBlobUrl(rjVoices.endingAudioUrl).then((url) => {
        if (!url) {
          audioSynth.playChimeEffect();
          setTimeout(finishEnding, 4500);
          return;
        }

        if (!rjAudioRef.current) rjAudioRef.current = new Audio();
        rjAudioRef.current.src = url;
        rjAudioRef.current.volume = isMuted ? 0 : volume;
        rjAudioRef.current.play().catch((e) => console.log('Ending voice audio error:', e));

        rjAudioRef.current.onended = () => {
          finishEnding();
        };

        const durationSecs = rjAudioRef.current.duration && !isNaN(rjAudioRef.current.duration)
          ? rjAudioRef.current.duration + 1.5
          : 6;
        setTimeout(finishEnding, durationSecs * 1000);
      });
    } else {
      audioSynth.playChimeEffect();
      setTimeout(finishEnding, 4500);
    }
  };

  // Trigger Interstitial Emotional Message between songs
  const triggerSongEndInterlude = () => {
    // Check if ending broadcast condition (last track reached without loop)
    if (currentTrackIndex >= playlist.length - 1 && repeatMode === 'off') {
      triggerEndingBroadcast();
      return;
    }

    if (customAudioRef.current) {
      customAudioRef.current.pause();
    }

    setShowEmotionalCard(true);
    const nextMsgIdx = (emotionalCardIndex + 1) % Math.max(1, messages.length || 1);
    setEmotionalCardIndex(nextMsgIdx);

    const rjClips = rjVoices?.betweenSongClips || [];
    const clip = rjClips.length > 0 ? rjClips[nextMsgIdx % rjClips.length] : null;

    const activeMsg = messages[nextMsgIdx % Math.max(1, messages.length)] || {
      title: "Broadcast Interlude 🌸",
      quote: "In every pause between notes, I am sending you a warm, quiet hug.",
      subtext: "Transitioning to the next melody..."
    };

    const displayTitle = clip?.title || activeMsg.title;
    const displayQuote = clip?.transcript || activeMsg.quote;
    const displaySubtext = clip ? "RJ Live Message • Mendhak FM 🐸" : activeMsg.subtext;

    setActiveInterludeData({
      title: displayTitle,
      quote: displayQuote,
      subtext: displaySubtext
    });

    // Typing effect for subtitle display
    let charIdx = 0;
    setTypingText('');
    const typingInterval = setInterval(() => {
      if (charIdx < displayQuote.length) {
        setTypingText(displayQuote.slice(0, charIdx + 1));
        charIdx++;
      } else {
        clearInterval(typingInterval);
      }
    }, 35);

    let isFinished = false;

    const finishInterlude = () => {
      if (isFinished) return;
      isFinished = true;
      clearInterval(typingInterval);
      if (interludeTimerRef.current) clearTimeout(interludeTimerRef.current);
      if (rjAudioRef.current) {
        rjAudioRef.current.onended = null;
        rjAudioRef.current.pause();
      }
      setShowEmotionalCard(false);
      handleNextTrack(false);
      setIsPlaying(true);
    };

    if (clip?.audioUrl) {
      getAudioBlobUrl(clip.audioUrl).then((url) => {
        if (!url) {
          audioSynth.playChimeEffect();
          interludeTimerRef.current = setTimeout(finishInterlude, 3000);
          return;
        }

        if (!rjAudioRef.current) rjAudioRef.current = new Audio();
        rjAudioRef.current.src = url;
        rjAudioRef.current.volume = isMuted ? 0 : volume;
        rjAudioRef.current.play().catch((e) => console.log('Between song voice error:', e));

        rjAudioRef.current.onended = () => {
          finishInterlude();
        };

        const durationSecs = rjAudioRef.current.duration && !isNaN(rjAudioRef.current.duration)
          ? rjAudioRef.current.duration + 1.5
          : 6;
        interludeTimerRef.current = setTimeout(finishInterlude, durationSecs * 1000);
      });
    } else {
      audioSynth.playChimeEffect();
      interludeTimerRef.current = setTimeout(finishInterlude, 3000);
    }
  };

  // Seek bar handler
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setTrackProgress(newTime);
    if (customAudioRef.current && activeTrack.audioUrl) {
      customAudioRef.current.currentTime = newTime;
    }
  };

  // Volume change handler
  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol);
    setIsMuted(false);
    audioSynth.setVolume(newVol);
    if (customAudioRef.current) customAudioRef.current.volume = newVol;
  };

  // Station Change Handler
  const changeStation = (newIndex: number) => {
    if (newIndex === currentStationIndex) return;
    audioSynth.playTuningClick();
    setCurrentStationIndex(newIndex);
    setCurrentTrackIndex(0);
    setTrackProgress(0);
  };

  // Toggle Play / Pause
  const togglePlay = () => {
    if (!isPlaying) {
      setIsPlaying(true);
      audioSynth.setVolume(isMuted ? 0 : volume);
      audioSynth.playChimeEffect();
      setShowEmotionalCard(false);
    } else {
      setIsPlaying(false);
      audioSynth.stop();
      if (customAudioRef.current) customAudioRef.current.pause();
    }
  };

  // Heart Reaction
  const handleSendHeartReaction = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (rect.left + rect.width / 2) / window.innerWidth;
    const y = (rect.top + rect.height / 2) / window.innerHeight;

    audioSynth.playChimeEffect();

    confetti({
      particleCount: 25,
      spread: 70,
      origin: { x, y },
      shapes: ['star', 'circle'],
      colors: ['#FF9A9A', '#FFD6E7', '#FFF3B0', '#FFD8C2'],
      scalar: 1.1,
    });
  };

  // Add Love Whisper
  const handleAddWhisper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWhisperText.trim()) return;

    const updated = [newWhisperText.trim(), ...loveWhispers];
    setLoveWhispers(updated);
    localStorage.setItem('mendhak_love_whispers', JSON.stringify(updated));
    setNewWhisperText('');
    setIsWhisperSent(true);

    confetti({
      particleCount: 15,
      spread: 40,
      colors: ['#FF9A9A', '#FFD6E7'],
    });

    setTimeout(() => setIsWhisperSent(false), 2000);
  };

  const activeMessage = messages[emotionalCardIndex % (messages.length || 1)] || {
    title: "Broadcast Interlude 🌸",
    quote: "In every pause between notes, I am sending you a warm, quiet hug.",
    subtext: "Song transitioning with love..."
  };

  return (
    <>
      <div className="relative min-h-screen pb-12 pt-4 px-3 sm:px-4 max-w-md mx-auto select-none z-10 flex flex-col justify-between">
      {/* Top Header Bar */}
      <motion.div
        className="glass-card rounded-2xl p-3 flex items-center justify-between border border-white/90 shadow-xs"
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
      >
        <button
          onClick={onBackToLanding}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/70 hover:bg-white text-xs font-bold text-[#6D2E46] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Landing</span>
        </button>

        {/* Blinking ON AIR Tag with Secret Double Tap for Admin */}
        <div
          onClick={handleBadgeDoubleTap}
          onDoubleClick={handleBadgeDoubleTap}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-widest shadow-md border border-white cursor-pointer relative select-none transition-all ${
            isOnAir && isPlaying
              ? 'bg-[#FF9A9A] text-white'
              : isOnAir
              ? 'bg-[#FF9A9A]/80 text-white'
              : 'bg-gray-400 text-white'
          }`}
          title="Mendhak Radio 🐸"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isOnAir && isPlaying ? 'bg-white animate-ping' : 'bg-white/50'
            }`}
          />
          <span>{isOnAir ? radioConfig.onAirText || 'ON AIR' : 'OFF AIR'}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setIsLoveLetterOpen(true)}
            className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF9A9A] to-[#FF8282] hover:opacity-95 text-white transition-transform hover:scale-105 cursor-pointer shadow-xs flex items-center gap-1 font-bold text-xs active:scale-95 animate-pulse"
            title="Read Love Letter 💌"
          >
            <Heart className="w-3.5 h-3.5 fill-current" />
            <span className="hidden sm:inline">Love Letter</span>
          </button>
          <button
            onClick={() => setIsPlaylistDrawerOpen(!isPlaylistDrawerOpen)}
            className={`p-1.5 rounded-xl transition-all cursor-pointer ${
              isPlaylistDrawerOpen
                ? 'bg-[#FF9A9A] text-white'
                : 'bg-white/80 hover:bg-white text-[#6D2E46] border border-[#FFD6E7]/60'
            }`}
            title="Toggle Playlist Drawer"
          >
            <ListMusic className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsSecretLetterOpen(true)}
            className="p-1.5 rounded-xl bg-[#FFD6E7]/80 hover:bg-[#FFD6E7] text-[#6D2E46] transition-transform hover:scale-110 cursor-pointer"
            title="Read Secret Letter"
          >
            <Mail className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsScrapbookOpen(true)}
            className="p-1.5 rounded-xl bg-[#FFF3B0]/80 hover:bg-[#FFF3B0] text-[#6D2E46] transition-transform hover:scale-110 cursor-pointer"
            title="Our Memory Scrapbook"
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            onClick={onTriggerAdminLogin}
            className="p-1.5 rounded-xl bg-white/80 hover:bg-white text-[#6D2E46] border border-[#FFD6E7]/60 transition-transform hover:scale-110 cursor-pointer shadow-2xs"
            title="Admin Panel ⚙️"
          >
            <Shield className="w-4 h-4 text-[#FF9A9A]" />
          </button>
        </div>
      </motion.div>

      {/* Main Vintage Radio Display Panel */}
      <motion.div
        className={`mt-3 glass-panel rounded-3xl p-5 border border-white/90 shadow-xl relative overflow-hidden flex flex-col items-center transition-all ${
          isPlaying ? 'shadow-[0_0_25px_rgba(255,154,154,0.3)]' : ''
        }`}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{
          opacity: 1,
          scale: 1,
          y: isPlaying ? [-2, 2, -2] : 0,
        }}
        transition={{
          opacity: { duration: 0.5 },
          y: { repeat: Infinity, duration: 4, ease: 'easeInOut' },
        }}
      >
        <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#FFD6E7] via-[#FFF3B0] to-[#D8F3DC]" />

        {/* Station Header Info */}
        <div className="w-full flex items-center justify-between mb-3 px-1">
          <div className="flex items-center gap-2">
            <span className="text-2xl filter drop-shadow">{activeStation.hostAvatar}</span>
            <div className="text-left">
              <h3 className="text-sm font-bold text-[#5A4A42] leading-tight flex items-center gap-1.5">
                <span>{activeStation.name}</span>
                <span className="text-[10px] text-[#FF9A9A] font-mono">
                  (Track {currentTrackIndex + 1} of {playlist.length})
                </span>
              </h3>
              <p className="text-[10px] font-semibold text-[#8B7368]">
                Host: {activeStation.hostName}
              </p>
            </div>
          </div>

          <div className="px-3 py-1 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-right">
            <span className="text-base font-black font-mono text-[#FF9A9A]">
              {activeStation.frequency.toFixed(1)}
            </span>
            <span className="text-[9px] font-bold text-[#8B7368] ml-1">MHz</span>
          </div>
        </div>

        {/* Station Selector Bar */}
        <div className="w-full my-2 bg-white/80 p-2.5 rounded-2xl border border-[#FFD6E7] shadow-inner space-y-1.5">
          <div className="flex justify-between items-center text-[10px] font-bold text-[#8B7368] px-1">
            <span>88.5</span>
            <span>94.3</span>
            <span>98.7</span>
            <span>107.9</span>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {stations.map((st, idx) => (
              <button
                key={st.id}
                onClick={() => changeStation(idx)}
                className={`flex-1 min-w-[70px] py-1.5 px-2 rounded-xl text-[10px] font-bold transition-all cursor-pointer border ${
                  idx === currentStationIndex
                    ? 'bg-[#FF9A9A] text-white border-white shadow-xs scale-102'
                    : 'bg-[#FFF8EE] text-[#5A4A42] border-[#FFD6E7] hover:bg-white'
                }`}
              >
                {st.frequency} FM
              </button>
            ))}
          </div>
        </div>

        {/* Featured Handwritten Love Letter Banner Button */}
        <motion.button
          onClick={() => setIsLoveLetterOpen(true)}
          className="w-full my-2 p-2.5 rounded-2xl bg-gradient-to-r from-[#FFD6E7] via-[#FFF3B0] to-[#FFD6E7] border-2 border-white shadow-xs hover:shadow-md transition-all flex items-center justify-between cursor-pointer active:scale-98 group"
          whileHover={{ scale: 1.01 }}
        >
          <div className="flex items-center gap-2.5 text-left">
            <div className="w-9 h-9 rounded-xl bg-white/90 text-[#6D2E46] flex items-center justify-center text-lg shadow-2xs group-hover:scale-110 transition-transform">
              💌
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-[#6D2E46] flex items-center gap-1.5">
                <span>Handwritten Love Letter</span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#FF9A9A] text-white text-[9px] font-mono font-bold uppercase tracking-wider">
                  Pages
                </span>
              </h4>
              <p className="text-[10px] text-[#8B6B69] font-medium line-clamp-1">
                {settings?.loveLetter?.title || 'A beautiful letter written with love & music'}
              </p>
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white text-[#6D2E46] text-xs font-bold shadow-2xs flex items-center gap-1 group-hover:bg-[#FF9A9A] group-hover:text-white transition-colors">
            <span>Read</span>
            <Heart className="w-3.5 h-3.5 fill-current text-[#FF9A9A] group-hover:text-white" />
          </div>
        </motion.button>

        {/* Hidden Digital Notes Feature on Stations */}
        <HiddenNotesFeature
          currentStation={activeStation}
          stations={stations}
          listenerName={settings?.listenerName}
        />

        {/* Cassette & Now Playing Visualizer Panel or No Songs State */}
        {!hasUploadedSongs || !activeTrack ? (
          <div className="w-full my-4 py-8 px-4 rounded-2xl bg-[#FFF8EE] border-2 border-white shadow-inner flex flex-col items-center justify-center text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#FFD6E7] text-[#6D2E46] flex items-center justify-center mb-1 shadow-xs">
              <Music2 className="w-6 h-6 text-[#FF9A9A]" />
            </div>
            <h4 className="text-sm font-bold text-[#5A4A42]">No songs available.</h4>
            <p className="text-xs text-[#8B7368] max-w-xs">
              Please upload an MP3 song in the Admin Panel to start broadcasting.
            </p>
            <button
              onClick={onTriggerAdminLogin}
              className="mt-2 px-4 py-2 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white font-bold text-xs uppercase tracking-wider shadow-xs cursor-pointer flex items-center gap-1.5 transition-transform active:scale-95"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload MP3 Song</span>
            </button>
          </div>
        ) : (
          <>
            {/* Cassette & Now Playing Visualizer Panel */}
            <div className="relative w-full h-44 sm:h-48 my-2 rounded-3xl bg-[#FFF8EE] border-2 border-white shadow-inner p-3.5 flex flex-col justify-between overflow-hidden">
              <div className="flex justify-between items-center relative z-5">
                <span className="text-[10px] font-mono font-bold text-[#FF9A9A] uppercase tracking-wider">
                  {activeStation.tagline}
                </span>
                <Sparkles className={`w-4 h-4 text-[#FF9A9A] ${isPlaying ? 'animate-spin-slow' : ''}`} />
              </div>

              {/* AI Radio Host Intro Voice Subtitle Overlay */}
              <AnimatePresence>
                {showIntroVoice && (
                  <motion.div
                    className="absolute inset-2 bg-[#FFF8EE]/95 backdrop-blur-md rounded-2xl p-3 flex flex-col items-center justify-center text-center z-25 border border-[#FFD6E7] shadow-lg"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                  >
                    <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFD6E7] text-[#6D2E46] text-[10px] font-extrabold uppercase tracking-widest mb-1 shadow-2xs">
                      <Sparkles className="w-3 h-3 text-[#FF9A9A] animate-pulse" />
                      <span>🎙️ AI Radio Host Broadcast Intro</span>
                    </div>
                    <p className="text-xs sm:text-sm font-serif-love italic text-[#5A4A42] leading-relaxed my-1 font-semibold px-2">
                      "{introSubtitlesList[introSubtitleIndex] || DEFAULT_INTRO_SUBTITLES[0]}"
                    </p>
                    <span className="text-[9px] font-mono font-bold text-[#8B7368] animate-pulse">
                      Broadcast Intro • Listen with love 🐸💛
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Ending Broadcast Overlay */}
              <AnimatePresence>
                {isEndingBroadcast && (
                  <motion.div
                    className="absolute inset-2 bg-[#5A4A42]/95 text-white backdrop-blur-md rounded-2xl p-3 flex flex-col items-center justify-center text-center z-30 border border-pink-300/40 shadow-2xl"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.6 }}
                  >
                    <div className="w-8 h-8 rounded-full bg-pink-400/30 border border-pink-300 text-pink-200 flex items-center justify-center mb-1 animate-pulse">
                      <Radio className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-pink-200 bg-white/15 px-2.5 py-0.5 rounded-full mb-1 border border-white/20">
                      📻 Broadcast Finished
                    </span>
                    <p className="text-xs font-serif-love italic text-pink-100 leading-relaxed my-1 px-1">
                      "{rjVoices?.endingTranscript || 'If you ever miss me... just press Play again. I\'ll always be here waiting.'}"
                    </p>
                    <p className="text-[9px] font-mono text-pink-200/80 mt-1 animate-pulse">
                      Fading to landing page... 🌸
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Interstitial Emotional Message Overlay */}
              <AnimatePresence>
                {showEmotionalCard && (
                  <motion.div
                    className="absolute inset-2 bg-white/95 backdrop-blur-md rounded-2xl p-3 flex flex-col items-center justify-center text-center z-20 border border-[#FFD6E7] shadow-lg"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                  >
                    <Sparkles className="w-5 h-5 text-[#FF9A9A] animate-pulse mb-1" />
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#6D2E46] bg-[#FFD6E7] px-2.5 py-0.5 rounded-full mb-1">
                      {activeInterludeData.title || activeMessage.title}
                    </span>
                    <p className="text-xs font-serif-love italic text-[#5A4A42] leading-relaxed my-1">
                      "{typingText || activeInterludeData.quote || activeMessage.quote}"
                    </p>
                    <p className="text-[9px] font-bold text-[#8B7368] animate-pulse mt-1">
                      {activeInterludeData.subtext || activeMessage.subtext}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Prominent Album Artwork & Now Playing Stage */}
              <div className="absolute bottom-2.5 inset-x-3 bg-white/90 backdrop-blur-md rounded-2xl p-2.5 border border-white/90 shadow-md flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 overflow-hidden flex-1">
                  {/* Album Cover Art Display Frame (with Vinyl spin effect) */}
                  <div className="relative w-16 h-16 sm:w-20 sm:h-20 shrink-0">
                    {/* Spinning Vinyl Record peek behind cover */}
                    <div
                      className={`absolute inset-0 rounded-full bg-neutral-900 border-2 border-neutral-700 flex items-center justify-center shadow-md transition-all ${
                        isPlaying && !showEmotionalCard ? 'animate-spin-slow translate-x-2' : ''
                      }`}
                      style={{ width: '92%', height: '92%', top: '4%', left: '4%' }}
                    >
                      <div className="w-5 h-5 rounded-full bg-pink-400 border border-white flex items-center justify-center">
                        <div className="w-1.5 h-1.5 rounded-full bg-neutral-900" />
                      </div>
                    </div>

                    {/* Artwork Container */}
                    <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-white">
                      <img
                        src={activeTrack.coverArtUrl || '/assets/default-cover.png'}
                        alt={activeTrack.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const imgElem = e.currentTarget as HTMLImageElement;
                          if (!imgElem.src.includes('/assets/default-cover.png')) {
                            imgElem.src = '/assets/default-cover.png';
                          } else {
                            // If default-cover fails too, hide image element so parent fallback/illustration is visible
                            imgElem.style.display = 'none';
                          }
                        }}
                        className="w-full h-full object-cover rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Song Metadata */}
                  <div className="text-left flex-1 min-w-0">
                    <p className="text-[9px] font-extrabold text-[#FF9A9A] uppercase tracking-wider flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF9A9A] animate-ping" />
                      {radioConfig.onAirText || 'NOW BROADCASTING LIVE'}
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-[#4A3E3D] truncate leading-tight my-0.5">
                      {activeTrack.title}
                    </p>
                    <p className="text-[11px] font-semibold text-[#6D2E46] truncate">
                      {activeTrack.artist}
                    </p>
                    <p className="text-[9px] text-[#8B7368] font-medium truncate mt-0.5">
                      {activeTrack.mood} {activeTrack.fileSize ? `• ${activeTrack.fileSize}` : ''}
                    </p>
                  </div>
                </div>

                {/* Animated Sound Equalizer / Music Icon */}
                <div className="flex items-center gap-1 shrink-0 px-1">
                  {isPlaying && !showEmotionalCard ? (
                    <div className="flex items-end gap-0.5 h-6 px-1">
                      <div className="w-1 bg-[#FF9A9A] rounded-full animate-bounce h-3" style={{ animationDelay: '0ms' }} />
                      <div className="w-1 bg-[#FF8282] rounded-full animate-bounce h-6" style={{ animationDelay: '150ms' }} />
                      <div className="w-1 bg-[#FFD6E7] rounded-full animate-bounce h-4" style={{ animationDelay: '300ms' }} />
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full border border-[#FFD6E7] flex items-center justify-center bg-[#FFF8EE]">
                      <Music2 className="w-4 h-4 text-[#FF9A9A]" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Interactive Audio Seek Bar */}
            <div className="w-full mt-2 space-y-1">
              <input
                type="range"
                min={0}
                max={totalDurationSeconds || 210}
                value={trackProgress}
                onChange={handleSeek}
                className="w-full h-2 bg-gray-200/80 rounded-full appearance-none cursor-pointer accent-[#FF9A9A]"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#8B7368] font-bold px-0.5">
                <span>{formatTime(trackProgress)}</span>
                <span>{activeTrack.duration}</span>
              </div>
            </div>
          </>
        )}

        {/* Player Secondary Options: Shuffle & Repeat */}
        <div className="w-full mt-2 flex items-center justify-between px-2 text-xs">
          <button
            onClick={() => setIsShuffle(!isShuffle)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl font-bold cursor-pointer transition-colors ${
              isShuffle ? 'bg-[#FF9A9A] text-white' : 'bg-white/60 text-[#8B7368] hover:bg-white'
            }`}
            title="Toggle Shuffle"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span className="text-[10px]">Shuffle</span>
          </button>

          <button
            onClick={() => {
              if (repeatMode === 'off') setRepeatMode('all');
              else if (repeatMode === 'all') setRepeatMode('one');
              else setRepeatMode('off');
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl font-bold cursor-pointer transition-colors ${
              repeatMode !== 'off' ? 'bg-[#FF9A9A] text-white' : 'bg-white/60 text-[#8B7368] hover:bg-white'
            }`}
            title="Toggle Repeat"
          >
            {repeatMode === 'one' ? <Repeat1 className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
            <span className="text-[10px]">
              {repeatMode === 'off' ? 'Repeat Off' : repeatMode === 'all' ? 'Repeat All' : 'Repeat 1'}
            </span>
          </button>
        </div>

        {/* Primary Controls & Volume Slider */}
        <div className="w-full mt-3 flex items-center justify-between px-1 gap-2">
          <button
            onClick={handleSendHeartReaction}
            className="p-2.5 rounded-full bg-[#FFD6E7]/80 hover:bg-[#FFD6E7] text-[#9C3D5A] transition-transform hover:scale-110 cursor-pointer"
            title="Send Heart Reaction"
          >
            <Heart className="w-5 h-5 fill-current animate-pulse" />
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrevTrack}
              className="p-2.5 rounded-full bg-white/80 hover:bg-white text-[#5A4A42] border border-[#FFD6E7] shadow-xs cursor-pointer hover:scale-105 transition-transform"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              onClick={togglePlay}
              className="w-12 h-12 rounded-full bg-[#FF9A9A] hover:bg-[#FF8282] text-white flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer"
            >
              {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
            </button>

            <button
              onClick={() => handleNextTrack(true)}
              className="p-2.5 rounded-full bg-white/80 hover:bg-white text-[#5A4A42] border border-[#FFD6E7] shadow-xs cursor-pointer hover:scale-105 transition-transform"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>
          </div>

          {/* Volume Control Slider */}
          <div className="flex items-center gap-1.5 bg-white/80 p-1.5 rounded-2xl border border-[#FFD6E7]">
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="text-[#5A4A42] cursor-pointer"
            >
              {isMuted || volume === 0 ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4 text-[#FF9A9A]" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="w-14 h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-[#FF9A9A]"
            />
          </div>
        </div>
      </motion.div>

      {/* Collapsible Playlist Drawer Modal / Sheet */}
      <AnimatePresence>
        {isPlaylistDrawerOpen && (
          <motion.div
            className="mt-3 glass-panel rounded-3xl p-4 border border-white/90 shadow-xl space-y-3"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#FFD6E7]">
              <div className="flex items-center gap-2">
                <ListMusic className="w-4 h-4 text-[#FF9A9A]" />
                <h4 className="text-xs font-bold text-[#6D2E46]">
                  Playlist • {activeStation.name} ({playlist.length} Songs)
                </h4>
              </div>

              <button
                onClick={() => setIsPlaylistDrawerOpen(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {playlist.length === 0 ? (
                <div className="p-4 text-center space-y-1 bg-white/60 rounded-2xl border border-[#FFD6E7]">
                  <p className="text-xs font-bold text-[#6D2E46]">No songs available.</p>
                  <p className="text-[10px] text-[#8B7368]">Upload an MP3 in the Admin Panel to broadcast.</p>
                </div>
              ) : (
                playlist.map((tr, idx) => (
                  <div
                    key={tr.id || idx}
                    onClick={() => {
                      setCurrentTrackIndex(idx);
                      setTrackProgress(0);
                      setIsPlaying(true);
                    }}
                    className={`p-2.5 rounded-2xl flex items-center justify-between transition-all cursor-pointer border ${
                      idx === currentTrackIndex
                        ? 'bg-[#FF9A9A] text-white border-white shadow-xs font-bold'
                        : 'bg-white/80 text-[#4A3E3D] border-[#FFD6E7] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <span className="text-xs font-mono opacity-80">{idx + 1}.</span>
                      <div className="w-8 h-8 rounded-lg overflow-hidden border border-white/60 shrink-0 bg-white shadow-2xs">
                        <img
                          src={tr.coverArtUrl || '/assets/default-cover.png'}
                          alt={tr.title}
                          onError={(e) => {
                            const imgElem = e.currentTarget as HTMLImageElement;
                            if (!imgElem.src.includes('/assets/default-cover.png')) {
                              imgElem.src = '/assets/default-cover.png';
                            } else {
                              imgElem.style.display = 'none';
                            }
                          }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="truncate text-left">
                        <p className="text-xs font-bold truncate">{tr.title}</p>
                        <p className="text-[10px] opacity-80 truncate">
                          {tr.artist} {tr.fileSize ? `• ${tr.fileSize}` : ''} • {tr.mood}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono opacity-80">{tr.duration}</span>
                      {idx === currentTrackIndex && isPlaying && (
                        <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Song Request Form Section */}
      <div className="mt-4 p-4 rounded-3xl glass-card border border-white/90 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
            <Music2 className="w-4 h-4 text-[#FF9A9A]" />
            <span>Request a Song for Mendhak FM</span>
          </span>
          <span className="text-[10px] bg-[#FFD6E7] text-[#6D2E46] px-2.5 py-0.5 rounded-full font-bold">
            Listener Request
          </span>
        </div>

        <form onSubmit={handleSubmitSongRequest} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-[#8B7368] mb-1">Song Title *</label>
              <input
                type="text"
                required
                value={requestSongTitle}
                onChange={(e) => setRequestSongTitle(e.target.value)}
                placeholder="e.g. Perfect"
                className="w-full px-3 py-2 rounded-xl bg-white/80 border border-[#FFD6E7] text-xs text-[#5A4A42] placeholder:text-[#B09A90] focus:outline-none focus:ring-2 focus:ring-[#FF9A9A]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#8B7368] mb-1">Artist Name *</label>
              <input
                type="text"
                required
                value={requestArtistName}
                onChange={(e) => setRequestArtistName(e.target.value)}
                placeholder="e.g. Ed Sheeran"
                className="w-full px-3 py-2 rounded-xl bg-white/80 border border-[#FFD6E7] text-xs text-[#5A4A42] placeholder:text-[#B09A90] focus:outline-none focus:ring-2 focus:ring-[#FF9A9A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-[#8B7368] mb-1">Your Name (Optional)</label>
              <input
                type="text"
                value={requestListenerName}
                onChange={(e) => setRequestListenerName(e.target.value)}
                placeholder={settings?.listenerName || "e.g. Mendhak"}
                className="w-full px-3 py-2 rounded-xl bg-white/80 border border-[#FFD6E7] text-xs text-[#5A4A42] placeholder:text-[#B09A90] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#8B7368] mb-1">Dedication Note (Optional)</label>
              <input
                type="text"
                value={requestDedication}
                onChange={(e) => setRequestDedication(e.target.value)}
                placeholder="e.g. For our special evening ❤️"
                className="w-full px-3 py-2 rounded-xl bg-white/80 border border-[#FFD6E7] text-xs text-[#5A4A42] placeholder:text-[#B09A90] focus:outline-none"
              />
            </div>
          </div>

          <motion.button
            type="submit"
            disabled={isSubmittingRequest}
            animate={
              isRequestSuccessAnimating
                ? { scale: [1, 1.06, 0.98, 1.04, 1] }
                : { scale: 1 }
            }
            transition={{ duration: 0.6 }}
            className={`w-full py-2.5 rounded-xl font-bold text-xs shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-98 disabled:opacity-50 relative overflow-hidden ${
              isRequestSuccessAnimating
                ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 text-white shadow-md'
                : 'bg-gradient-to-r from-[#FF9A9A] to-[#FF8282] hover:opacity-95 text-white'
            }`}
          >
            {isRequestSuccessAnimating ? (
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="flex items-center gap-1.5"
              >
                <motion.div
                  animate={{ scale: [1, 1.3, 1] }}
                  transition={{ repeat: Infinity, duration: 1 }}
                  className="bg-white/20 p-0.5 rounded-full flex items-center justify-center"
                >
                  <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                </motion.div>
                <span>Request Sent with Love!</span>
                <motion.div
                  animate={{ scale: [1, 1.4, 1] }}
                  transition={{ repeat: Infinity, duration: 0.8 }}
                >
                  <Heart className="w-3.5 h-3.5 text-rose-200 fill-rose-200" />
                </motion.div>
              </motion.div>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmittingRequest ? 'Submitting Request...' : 'Submit Song Request 🎵'}</span>
              </>
            )}

            {/* Floating cute heart particles when request succeeds */}
            <AnimatePresence>
              {isRequestSuccessAnimating && (
                <>
                  <motion.span
                    initial={{ y: 10, x: -30, opacity: 1, scale: 0.5 }}
                    animate={{ y: -30, x: -50, opacity: 0, scale: 1.2 }}
                    transition={{ duration: 1.2, ease: "easeOut" }}
                    className="absolute text-base pointer-events-none"
                  >
                    ❤️
                  </motion.span>
                  <motion.span
                    initial={{ y: 10, x: 20, opacity: 1, scale: 0.5 }}
                    animate={{ y: -35, x: 45, opacity: 0, scale: 1.3 }}
                    transition={{ duration: 1.4, ease: "easeOut", delay: 0.1 }}
                    className="absolute text-base pointer-events-none"
                  >
                    💕
                  </motion.span>
                  <motion.span
                    initial={{ y: 10, x: 0, opacity: 1, scale: 0.5 }}
                    animate={{ y: -40, opacity: 0, scale: 1.4 }}
                    transition={{ duration: 1.3, ease: "easeOut", delay: 0.2 }}
                    className="absolute text-base pointer-events-none"
                  >
                    ✨
                  </motion.span>
                </>
              )}
            </AnimatePresence>
          </motion.button>
        </form>

        {requestSuccessNotice && (
          <p className="text-[11px] text-emerald-700 bg-emerald-50/90 border border-emerald-200 p-2.5 rounded-xl font-bold text-center animate-fade-in">
            {requestSuccessNotice}
          </p>
        )}
      </div>

      {/* Love Whispers Section */}
      <div className="mt-4 p-4 rounded-3xl glass-card border border-white/90 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4 text-[#FF9A9A]" />
            <span>Send a Love Whisper to Radio</span>
          </span>
          <span className="text-[10px] text-[#8B7368] font-bold">Private & Instant</span>
        </div>

        <form onSubmit={handleAddWhisper} className="flex gap-2">
          <input
            type="text"
            value={newWhisperText}
            onChange={(e) => setNewWhisperText(e.target.value)}
            placeholder="Type a cute note or request..."
            className="flex-1 px-3.5 py-2 rounded-xl bg-white/80 border border-[#FFD6E7] text-xs focus:outline-none"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-[#FF9A9A] text-white font-bold text-xs flex items-center gap-1 cursor-pointer hover:bg-[#FF8282]"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>

        {isWhisperSent && (
          <p className="text-[11px] text-emerald-600 font-bold text-center">
            ✓ Whisper received at Mendhak FM studio! 💌
          </p>
        )}

        <div className="space-y-1.5 max-h-24 overflow-y-auto pt-1">
          {loveWhispers.map((w, i) => (
            <div
              key={i}
              className="text-xs px-3 py-1.5 rounded-xl bg-white/60 border border-white text-[#5A4A42] italic font-serif-love flex items-center justify-between"
            >
              <span>"{w}"</span>
              <Heart className="w-3 h-3 text-[#FF9A9A] fill-current" />
            </div>
          ))}
        </div>
      </div>

      {/* Secret Letter Modal */}
      <SecretLettersModal
        isOpen={isSecretLetterOpen}
        onClose={() => setIsSecretLetterOpen(false)}
        station={activeStation}
        settings={settings}
      />

      {/* Memory Scrapbook Modal */}
      <MemoryScrapbookModal
        isOpen={isScrapbookOpen}
        onClose={() => setIsScrapbookOpen(false)}
      />

      {/* Love Letter Modal */}
      <LoveLetterModal
        isOpen={isLoveLetterOpen}
        onClose={() => setIsLoveLetterOpen(false)}
        giftSettings={settings}
      />
    </div>
    </>
  );
};


