import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MessageCircle,
  X,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  Trash2,
  Heart,
  Music,
  BookOpen,
  Smile,
  CloudRain,
  Moon,
  Bot,
  Copy,
  Check,
  Settings,
  Key,
  ExternalLink,
  Info
} from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import { RadioStation, GiftSettings, Track } from '../types';

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  category?: 'song' | 'letter' | 'message' | 'tts' | 'general';
}

interface MendhakAiAssistantProps {
  stations: RadioStation[];
  currentStation?: RadioStation;
  currentTrack?: Track | null;
  giftSettings: GiftSettings;
  isPwaBannerVisible?: boolean;
}

const DEFAULT_WELCOME_MESSAGE: Message = {
  id: 'welcome-1',
  sender: 'ai',
  text: "🐸 Ribbit! Hi there! I'm **Mendhak AI**, your personal romantic radio assistant! 💖✨\n\nHow can I help you today? You can ask me to:\n- 🎵 **Recommend a song** based on your current mood\n- 💌 **Help write a romantic love letter**\n- 💬 **Suggest cute love messages**\n- 🗣️ **Read the handwritten love letter aloud**\n- 📻 **Answer questions** about songs on Mendhak FM",
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
};

export const MendhakAiAssistant: React.FC<MendhakAiAssistantProps> = ({
  stations,
  currentStation,
  currentTrack,
  giftSettings,
  isPwaBannerVisible = false,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [customApiKey, setCustomApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem('mendhak_gemini_api_key') || '';
    } catch {
      return '';
    }
  });
  const [apiKeySavedToast, setApiKeySavedToast] = useState<boolean>(false);

  const [inputText, setInputText] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Text-To-Speech (TTS) state for reading love letter aloud
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [ttsCurrentPage, setTtsCurrentPage] = useState<number>(0);

  // Log API key status on mount & key changes
  useEffect(() => {
    const keyInStorage = localStorage.getItem('mendhak_gemini_api_key');
    console.log('[Mendhak AI Client] Component initialized.', {
      stateKeyPresent: Boolean(customApiKey),
      localStorageKeyPresent: Boolean(keyInStorage),
      keyLength: keyInStorage ? keyInStorage.length : 0,
    });
  }, [customApiKey]);

  const handleSaveApiKey = (keyToSave: string) => {
    triggerHaptic('success');
    const trimmed = keyToSave.trim();
    setCustomApiKey(trimmed);
    try {
      if (trimmed) {
        localStorage.setItem('mendhak_gemini_api_key', trimmed);
        console.log('[Mendhak AI Client] Gemini API key saved to local storage successfully. Key length:', trimmed.length);
      } else {
        localStorage.removeItem('mendhak_gemini_api_key');
        console.log('[Mendhak AI Client] Gemini API key removed from local storage.');
      }
    } catch (e) {
      console.error('[Mendhak AI Client] Failed to write key to local storage:', e);
    }
    setApiKeySavedToast(true);
    setTimeout(() => setApiKeySavedToast(false), 2500);
  };

  // Chat Messages State initialized from localStorage
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem('mendhak_ai_chat_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return [DEFAULT_WELCOME_MESSAGE];
  });

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Save messages to local storage
  useEffect(() => {
    try {
      localStorage.setItem('mendhak_ai_chat_history', JSON.stringify(messages));
    } catch {
      // ignore
    }
  }, [messages]);

  // Scroll to bottom on new message or open
  useEffect(() => {
    if (isOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isTyping]);

  // Clean up Web Speech API on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleOpen = () => {
    triggerHaptic('medium');
    setIsOpen(!isOpen);
  };

  const handleClearHistory = () => {
    triggerHaptic('double');
    if (confirm('Clear Mendhak AI chat history? 🐸')) {
      const reset = [DEFAULT_WELCOME_MESSAGE];
      setMessages(reset);
      localStorage.setItem('mendhak_ai_chat_history', JSON.stringify(reset));
    }
  };

  const handleCopyText = (id: string, text: string) => {
    triggerHaptic('light');
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // --- TEXT TO SPEECH (TTS) FOR HANDWRITTEN LOVE LETTER ---
  const handleReadLoveLetterAloud = () => {
    triggerHaptic('success');
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      alert('Text-To-Speech is not supported on this browser.');
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    const loveLetter = giftSettings.loveLetter;
    if (!loveLetter || !loveLetter.pages || loveLetter.pages.length === 0) {
      const noLetterMsg: Message = {
        id: Date.now().toString(),
        sender: 'ai',
        text: '🐸 No handwritten love letter found to read aloud! You can create one in Admin Panel > Love Letter tab! 💌',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, noLetterMsg]);
      return;
    }

    // Prepare combined text from all pages
    const fullText = loveLetter.pages
      .map((p, idx) => `Page ${idx + 1}. ${p.title ? p.title + '. ' : ''}${p.content}`)
      .join('. ');

    const finalSpeechText = `Dearest ${loveLetter.recipientName || giftSettings.listenerName || 'Love'}. A special handwritten love letter from ${loveLetter.senderName || giftSettings.senderName || 'Your Mendhak'}. ${fullText}. With all my love forever.`;

    const utterance = new SpeechSynthesisUtterance(finalSpeechText);
    utterance.rate = 0.9; // Soft, gentle reading speed
    utterance.pitch = 1.05; // Slightly warmer pitch

    // Try to select a smooth natural voice if available
    const voices = window.speechSynthesis.getVoices();
    const sweetVoice = voices.find(
      (v) =>
        v.lang.startsWith('en') &&
        (v.name.includes('Natural') || v.name.includes('Samantha') || v.name.includes('Karen') || v.name.includes('Google') || v.name.includes('Serena'))
    ) || voices.find((v) => v.lang.startsWith('en')) || null;

    if (sweetVoice) {
      utterance.voice = sweetVoice;
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
    };

    utterance.onend = () => {
      setIsSpeaking(false);
    };

    utterance.onerror = () => {
      setIsSpeaking(false);
    };

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);

    // Add chat note
    const ttsNotice: Message = {
      id: Date.now().toString(),
      sender: 'ai',
      text: `🗣️ **Reading Love Letter Aloud...**\n\n*"${loveLetter.title || 'My Dearest Love'}"* for ${loveLetter.recipientName || 'you'}.\n\nTap the speaker icon anytime to stop reading! 💕`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      category: 'tts',
    };
    setMessages((prev) => [...prev, ttsNotice]);
  };

  // --- LOCAL FALLBACK AI RESPONSE GENERATOR ---
  const generateOfflineResponse = (prompt: string): string => {
    const p = prompt.toLowerCase();

    // 1. Mood Recommendations
    if (p.includes('mood') || p.includes('happy') || p.includes('sad') || p.includes('rain') || p.includes('night') || p.includes('missing') || p.includes('emotions')) {
      let targetMood = 'romantic';
      if (p.includes('happy')) targetMood = 'upbeat';
      if (p.includes('rain')) targetMood = 'cozy';
      if (p.includes('night') || p.includes('late')) targetMood = 'relaxing';
      if (p.includes('missing') || p.includes('sad')) targetMood = 'emotional';

      const allTracks: Track[] = stations.flatMap((s) => s.playlist || []);
      const matched = allTracks.filter((t) => (t.mood || '').toLowerCase().includes(targetMood) || (t.genre || '').toLowerCase().includes(targetMood));

      const pickedTrack = matched.length > 0 ? matched[Math.floor(Math.random() * matched.length)] : allTracks[Math.floor(Math.random() * allTracks.length)];

      if (pickedTrack) {
        return `🐸 **Song Recommendation for your mood:**\n\n🎵 **"${pickedTrack.title}"** by *${pickedTrack.artist}*\n• **Mood:** ${pickedTrack.mood || 'Romantic'} ✨\n• **Duration:** ${pickedTrack.duration || '3:30'}\n\n*Why you'll love it:* This track is crafted to wrap your heart in warmth and soft nostalgia! Tap the Radio Player to tune in on Mendhak FM! 📻💖`;
      }
    }

    // 2. Love Letter Helper
    if (p.includes('letter') || p.includes('love letter') || p.includes('write')) {
      return `💌 **Handwritten Love Letter Idea for ${giftSettings.listenerName}:**\n\n"Dearest ${giftSettings.listenerName},\n\nEvery frequency on Mendhak FM plays a melody of you. Thank you for filling my world with laughter, soft rain drops, and unconditional warmth. Being with you is my favorite song that I never want to end.\n\nForever yours,\n${giftSettings.senderName} 🐸❤️"`;
    }

    // 3. Romantic Messages
    if (p.includes('message') || p.includes('text') || p.includes('quote') || p.includes('cute')) {
      const msgs = [
        `"You are my favorite notification, my favorite song, and my whole heart. 💖🐸"`,
        `"If love were a radio frequency, mine would be tuned to you forever on 107.9 FM ✨📻"`,
        `"Good morning my love! Just a reminder that Mendhak FM is broadcasting hugs to you all day long 🐥🌸"`,
        `"Distance means nothing when someone means everything. Thinking of you always! 💕"`,
      ];
      return `💬 **Romantic Message Suggestion:**\n\n${msgs[Math.floor(Math.random() * msgs.length)]}\n\n*(Tap the copy icon to send it right away!)*`;
    }

    // 4. Playlist & Station Questions
    if (p.includes('song') || p.includes('playlist') || p.includes('station') || p.includes('track')) {
      const activeSt = currentStation || stations[0];
      const count = activeSt?.playlist?.length || 0;
      return `📻 **Mendhak FM Playlist Details:**\n\nCurrently listening to **${activeSt?.name || 'Mendhak FM'}** (${activeSt?.frequency || 107.9} FM) hosted by **${activeSt?.hostName || 'RJ Mendhak'}**!\n\n• **Total tracks on station:** ${count} songs\n• **Current Track:** ${currentTrack ? `"${currentTrack.title}" by ${currentTrack.artist}` : 'Radio Broadcast'}\n\nYou can ask me to recommend songs for Happy, Rainy, Late Night, or Emotional moods! 🎵`;
    }

    // General fallback
    return `🐸 Ribbit! I am Mendhak AI, happy to help! You can ask me for song recommendations based on your emotion, romantic quotes for ${giftSettings.listenerName}, or tap **Read Love Letter Aloud** to hear your handwritten letter! 💕✨`;
  };

  // --- SEND USER MESSAGE ---
  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputText;
    if (!text.trim()) return;

    triggerHaptic('light');
    const userMsg: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputText('');
    setIsTyping(true);

    const activeApiKey = customApiKey || localStorage.getItem('mendhak_gemini_api_key') || '';
    console.log('[Mendhak AI Client] Sending message to server API...', {
      prompt: text.trim(),
      activeApiKeyPresent: Boolean(activeApiKey),
      keyLength: activeApiKey.length,
    });

    try {
      // Build context payload
      const contextPayload = {
        listenerName: giftSettings.listenerName,
        senderName: giftSettings.senderName,
        currentStation: currentStation
          ? { name: currentStation.name, frequency: currentStation.frequency, host: currentStation.hostName }
          : null,
        currentTrack: currentTrack ? { title: currentTrack.title, artist: currentTrack.artist, mood: currentTrack.mood } : null,
        totalStations: stations.length,
        playlistSample: stations.flatMap((s) => s.playlist || []).map((t) => ({ title: t.title, artist: t.artist, mood: t.mood })),
        loveLetterTitle: giftSettings.loveLetter?.title || 'Love Letter',
      };

      // Send to server API
      const res = await fetch('/api/mendhak-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: text.trim(),
          history: messages.map((m) => ({ sender: m.sender, text: m.text })),
          context: contextPayload,
          customApiKey: activeApiKey || undefined,
        }),
      });

      const data = await res.json();
      console.log('[Mendhak AI Client] Server API response received:', data);
      setIsTyping(false);

      let replyText = '';
      if (data && data.success && data.text) {
        replyText = data.text;
      } else if (data && data.noKey) {
        replyText = "🐸 Google Gemini API key is required for real AI responses! Please tap **⚙️ Settings** at the top right of this chat to enter your Gemini API key, or ask me for offline song suggestions!";
        setIsSettingsOpen(true);
      } else {
        replyText = generateOfflineResponse(text);
      }

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiMsg]);
      triggerHaptic('success');
    } catch (err) {
      console.error('[Mendhak AI Client] Connection or API call error:', err);
      setIsTyping(false);
      const fallbackReply = generateOfflineResponse(text);
      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: fallbackReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMsg]);
      triggerHaptic('success');
    }
  };

  return (
    <>
      {/* 🐸 FLOATING FROG BUTTON IN BOTTOM-RIGHT CORNER */}
      <div
        className={`fixed right-4 sm:right-5 z-[9999] transition-[bottom,transform] duration-300 ease-in-out ${
          isPwaBannerVisible
            ? 'bottom-[calc(102px+env(safe-area-inset-bottom,0px))] sm:bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))]'
            : 'bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))]'
        }`}
      >
        <motion.button
          onClick={handleToggleOpen}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          className="relative w-14 h-14 rounded-full bg-gradient-to-tr from-[#FFD6E7] via-[#FFF3B0] to-[#FF9A9A] p-0.5 shadow-2xl border-2 border-white flex items-center justify-center cursor-pointer group"
          title="Chat with Mendhak AI 🐸"
        >
          <div className="w-full h-full rounded-full bg-[#FFF8EE]/95 backdrop-blur-md flex items-center justify-center text-2xl relative">
            🐸
            {/* Glowing active heart badge */}
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#FF6B8B] text-white text-[9px] flex items-center justify-center font-bold shadow-xs animate-pulse">
              💖
            </span>
          </div>

          {/* Floating Label on Hover (Desktop) */}
          <div className="absolute right-16 top-1/2 -translate-y-1/2 px-3 py-1 rounded-xl bg-white/95 border border-pink-200 shadow-md text-xs font-bold text-[#6D2E46] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none hidden sm:block">
            Mendhak AI 💬
          </div>
        </motion.button>
      </div>

      {/* 🌸 PASTEL CHAT WINDOW MODAL / DRAWER */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className={`fixed right-4 sm:right-5 z-[10000] w-[calc(100vw-2rem)] sm:w-[420px] max-h-[85vh] h-[580px] rounded-3xl bg-[#FFF8EE]/98 backdrop-blur-2xl border-2 border-white/90 shadow-2xl flex flex-col overflow-hidden transition-[bottom] duration-300 ease-in-out ${
              isPwaBannerVisible
                ? 'bottom-[calc(102px+env(safe-area-inset-bottom,0px))] sm:bottom-22'
                : 'bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:bottom-22'
            }`}
          >
            {/* 1. PASTEL HEADER */}
            <div className="p-3.5 px-4 bg-gradient-to-r from-[#FFD6E7] via-[#FFF3B0] to-[#E2F0CB] border-b border-[#FFD6E7] flex items-center justify-between shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="relative w-10 h-10 rounded-2xl bg-[#FF9A9A] text-white flex items-center justify-center text-xl shadow-xs font-bold">
                  🐸
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-[#6D2E46] flex items-center gap-1.5">
                    <span>Mendhak AI</span>
                    <Sparkles className="w-3 h-3 text-amber-500 fill-current" />
                  </h3>
                  <p className="text-[10px] text-[#8B6B69] font-bold">
                    Romantic FM Assistant & Song AI
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {/* Read Love Letter Aloud TTS Button */}
                <button
                  onClick={handleReadLoveLetterAloud}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold shadow-2xs flex items-center gap-1 transition-colors cursor-pointer ${
                    isSpeaking
                      ? 'bg-[#FF6B8B] text-white animate-pulse'
                      : 'bg-white/80 hover:bg-white text-[#6D2E46] border border-pink-200'
                  }`}
                  title={isSpeaking ? 'Stop Reading Aloud' : 'Read Handwritten Love Letter Aloud'}
                >
                  {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#FF9A9A]" />}
                  <span className="text-[10px] hidden xs:inline">{isSpeaking ? 'Stop' : 'Read Aloud'}</span>
                </button>

                {/* Settings Button */}
                <button
                  onClick={() => {
                    triggerHaptic('light');
                    setIsSettingsOpen(!isSettingsOpen);
                  }}
                  className={`p-1.5 rounded-xl cursor-pointer transition-colors ${
                    isSettingsOpen ? 'bg-[#FF9A9A] text-white' : 'hover:bg-black/5 text-[#8B6B69]'
                  }`}
                  title="Mendhak AI Settings & Gemini API Key"
                >
                  <Settings className="w-4 h-4" />
                </button>

                {/* Clear Chat */}
                <button
                  onClick={handleClearHistory}
                  className="p-1.5 rounded-xl hover:bg-black/5 text-[#8B6B69] cursor-pointer"
                  title="Clear History"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                {/* Close Button */}
                <button
                  onClick={handleToggleOpen}
                  className="p-1.5 rounded-xl hover:bg-black/5 text-[#8B6B69] cursor-pointer"
                  title="Close"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>

            {/* SETTINGS VIEW PANEL */}
            {isSettingsOpen ? (
              <div className="flex-1 p-4 overflow-y-auto bg-[#FFF8EE] space-y-4 text-xs font-sans">
                <div className="p-3.5 rounded-2xl bg-white border border-[#FFD6E7] shadow-2xs space-y-3">
                  <div className="flex items-center gap-2 text-[#6D2E46] font-bold">
                    <Key className="w-4 h-4 text-[#FF9A9A]" />
                    <span>Google Gemini API Configuration</span>
                  </div>

                  <p className="text-[11px] text-[#8B6B69] leading-relaxed">
                    Mendhak AI uses the <strong>Google Gemini API</strong> (model: <code>gemini-3.6-flash</code>) for real romantic conversations, song recommendations, and love letter assistance.
                  </p>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-[#6D2E46] uppercase tracking-wider block">
                      Custom Gemini API Key
                    </label>
                    <input
                      type="password"
                      value={customApiKey}
                      onChange={(e) => setCustomApiKey(e.target.value)}
                      placeholder="AIzaSy..."
                      className="w-full px-3 py-2 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs text-[#6D2E46] placeholder-[#8B6B69]/50 focus:outline-none focus:border-[#FF9A9A] font-mono"
                    />
                    <p className="text-[10px] text-[#8B6B69]">
                      Leave empty to use server default environment key if set.
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      onClick={() => handleSaveApiKey(customApiKey)}
                      className="px-4 py-1.5 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white font-bold text-xs shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save Key</span>
                    </button>

                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] font-bold text-[#FF6B8B] hover:underline flex items-center gap-1"
                    >
                      <span>Get Free Gemini Key</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {apiKeySavedToast && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-2 rounded-xl bg-emerald-100 text-emerald-800 text-[10px] font-bold text-center border border-emerald-300"
                    >
                      ✨ Gemini API Key Saved Successfully!
                    </motion.div>
                  )}
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FFF3B0]/60 border border-amber-200 text-[#6D2E46] space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    <Info className="w-4 h-4 text-amber-600" />
                    <span>How Mendhak AI Works</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-[#8B6B69]">
                    <li>Connected to Google Gemini 3.6 Flash engine</li>
                    <li>Understands station playlist context & emotions</li>
                    <li>Saves your chat history during session</li>
                    <li>Reads love letters aloud via Web Speech API</li>
                  </ul>
                </div>

                <button
                  onClick={() => setIsSettingsOpen(false)}
                  className="w-full py-2.5 rounded-2xl bg-white border border-[#FFD6E7] text-[#6D2E46] font-bold text-xs hover:bg-[#FFD6E7]/30 transition-colors cursor-pointer"
                >
                  ← Back to Mendhak AI Chat
                </button>
              </div>
            ) : (
              <>
            {/* API KEY ALERT BANNER IF NOT CONFIGURED */}
            {!customApiKey && (
              <div className="px-3 py-2 bg-[#FFF3B0]/90 border-b border-amber-200/80 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-[#6D2E46] text-[11px] font-semibold">
                  <Key className="w-3.5 h-3.5 text-amber-600 shrink-0 animate-bounce" />
                  <span>Connect your Gemini API key in Settings.</span>
                </div>
                <button
                  onClick={() => setIsSettingsOpen(true)}
                  className="px-2.5 py-1 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white text-[10px] font-bold shadow-2xs shrink-0 cursor-pointer"
                >
                  ⚙️ Settings
                </button>
              </div>
            )}

            <div className="p-2.5 bg-white/50 border-b border-[#FFD6E7]/50 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
              <span className="text-[10px] font-bold text-[#8B6B69] shrink-0 ml-1">Quick Mood:</span>
              <button
                onClick={() => handleSendMessage('Recommend a happy upbeat song for today! 😊')}
                className="px-2.5 py-1 rounded-full bg-[#FFF3B0] hover:bg-[#FFE57F] text-[#6D2E46] text-[10px] font-bold border border-amber-200 whitespace-nowrap cursor-pointer transition-transform active:scale-95"
              >
                😊 Happy
              </button>
              <button
                onClick={() => handleSendMessage('Recommend a relaxing cozy song for rainy weather 🌧️')}
                className="px-2.5 py-1 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] text-[10px] font-bold border border-sky-200 whitespace-nowrap cursor-pointer transition-transform active:scale-95"
              >
                🌧️ Rain
              </button>
              <button
                onClick={() => handleSendMessage('Suggest a late night quiet lofi track 🌙')}
                className="px-2.5 py-1 rounded-full bg-[#F3E8FF] hover:bg-[#E9D5FF] text-[#6B21A8] text-[10px] font-bold border border-purple-200 whitespace-nowrap cursor-pointer transition-transform active:scale-95"
              >
                🌙 Late Night
              </button>
              <button
                onClick={() => handleSendMessage('Write a sweet romantic love message for my special one 💕')}
                className="px-2.5 py-1 rounded-full bg-[#FFD6E7] hover:bg-[#FFB7D5] text-[#6D2E46] text-[10px] font-bold border border-pink-200 whitespace-nowrap cursor-pointer transition-transform active:scale-95"
              >
                💌 Write Love Note
              </button>
            </div>

            {/* 3. CHAT MESSAGES BODY */}
            <div className="flex-1 p-3.5 overflow-y-auto space-y-3 font-sans text-xs">
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex gap-2 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.sender === 'ai' && (
                    <div className="w-7 h-7 rounded-xl bg-[#FF9A9A] text-white flex items-center justify-center text-xs shadow-2xs shrink-0 font-bold mt-1">
                      🐸
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] p-3 rounded-2xl text-xs leading-relaxed relative group ${
                      msg.sender === 'user'
                        ? 'bg-[#FF9A9A] text-white rounded-tr-xs shadow-xs font-medium'
                        : 'bg-white/90 text-[#6D2E46] border border-[#FFD6E7] rounded-tl-xs shadow-2xs'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{msg.text}</div>

                    <div className="flex items-center justify-between gap-2 mt-1.5 pt-1 border-t border-black/5 text-[9px] opacity-70">
                      <span>{msg.timestamp}</span>
                      {msg.sender === 'ai' && (
                        <button
                          onClick={() => handleCopyText(msg.id, msg.text)}
                          className="hover:opacity-100 flex items-center gap-0.5 cursor-pointer"
                          title="Copy message"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span className="text-emerald-600 font-bold">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}

              {/* Typing Animation */}
              {isTyping && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center gap-2 justify-start"
                >
                  <div className="w-7 h-7 rounded-xl bg-[#FF9A9A] text-white flex items-center justify-center text-xs shadow-2xs shrink-0 font-bold">
                    🐸
                  </div>
                  <div className="px-3.5 py-2.5 rounded-2xl bg-white/90 border border-[#FFD6E7] text-[#6D2E46] text-xs flex items-center gap-1.5 shadow-2xs">
                    <span className="text-[11px] font-bold text-[#8B6B69]">Mendhak AI is thinking</span>
                    <span className="flex items-center gap-1">
                      <motion.span
                        className="w-1.5 h-1.5 rounded-full bg-[#FF9A9A]"
                        animate={{ y: [0, -4, 0] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: 0 }}
                      />
                      <motion.span
                        className="w-1.5 h-1.5 rounded-full bg-[#FF9A9A]"
                        animate={{ y: [0, -4, 0] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }}
                      />
                      <motion.span
                        className="w-1.5 h-1.5 rounded-full bg-[#FF9A9A]"
                        animate={{ y: [0, -4, 0] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }}
                      />
                    </span>
                  </div>
                </motion.div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* 4. PASTEL CHAT INPUT */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="p-3 bg-white/80 border-t border-[#FFD6E7] flex items-center gap-2"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask Mendhak AI... (e.g. Recommend a song)"
                className="flex-1 px-3.5 py-2.5 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs text-[#6D2E46] placeholder-[#8B6B69]/60 font-medium focus:outline-none focus:border-[#FF9A9A] transition-colors"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || isTyping}
                className="w-9 h-9 rounded-2xl bg-[#FF9A9A] hover:bg-[#FF8282] disabled:opacity-40 text-white flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
