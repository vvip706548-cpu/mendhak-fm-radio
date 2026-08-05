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
  Copy,
  Check,
  Settings,
  Key,
  ExternalLink,
  Info,
  Mic,
  MicOff,
  Radio,
  AlertTriangle,
  Play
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
  onStartListening?: () => void;
}

const DEFAULT_WELCOME_MESSAGE: Message = {
  id: 'welcome-1',
  sender: 'ai',
  text: "🐸 Ribbit! Hi my dearest! I'm **Mendhak AI**, your real Gemini-powered romantic radio assistant! 💖✨\n\nHow can I make your heart smile today? Ask me anything in **Hindi, Hinglish, or English**:\n- 🎵 **\"Recommend a song for a rainy evening\"**\n- 💌 **\"Write a sweet romantic love letter for Priya\"**\n- 🌹 **\"Mujhe ek romantic hindi poem/shayari likh do\"**\n- 🗣️ **\"Read our handwritten love letter aloud\"**\n- 📻 **\"Play a happy track from Mendhak FM\"**",
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
};

export const MendhakAiAssistant: React.FC<MendhakAiAssistantProps> = ({
  stations,
  currentStation,
  currentTrack,
  giftSettings,
  isPwaBannerVisible = false,
  onStartListening,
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

  // Voice Input (SpeechRecognition) State
  const [isListening, setIsListening] = useState<boolean>(false);

  // Text-To-Speech (TTS) State
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [activeAudioMsgId, setActiveAudioMsgId] = useState<string | null>(null);
  const [autoTts, setAutoTts] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mendhak_auto_tts') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleAutoTts = () => {
    const nextVal = !autoTts;
    setAutoTts(nextVal);
    try {
      localStorage.setItem('mendhak_auto_tts', String(nextVal));
    } catch {
      // ignore
    }
    triggerHaptic('light');
  };

  const handleSaveApiKey = (keyToSave: string) => {
    triggerHaptic('success');
    const trimmed = keyToSave.trim();
    setCustomApiKey(trimmed);
    try {
      if (trimmed) {
        localStorage.setItem('mendhak_gemini_api_key', trimmed);
      } else {
        localStorage.removeItem('mendhak_gemini_api_key');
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
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
      setActiveAudioMsgId(null);
      const reset = [DEFAULT_WELCOME_MESSAGE];
      setMessages(reset);
      localStorage.setItem('mendhak_ai_chat_history', JSON.stringify(reset));
    }
  };

  const handleCopyText = (id: string, text: string) => {
    triggerHaptic('light');
    const cleanText = text.replace(/\[ACTION:[^\]]+\]/gi, '').trim();
    navigator.clipboard.writeText(cleanText);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // --- VOICE INPUT (SPEECH TO TEXT) ---
  const toggleVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice input is not supported in this browser. Please try Chrome or Safari! 🎤');
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        triggerHaptic('light');
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) {
          setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
          triggerHaptic('success');
        }
      };

      recognition.onerror = (err: any) => {
        console.error('Speech recognition error:', err);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (err) {
      console.error('Failed to start speech recognition:', err);
      setIsListening(false);
    }
  };

  // --- TEXT TO SPEECH (TTS) FOR AI MESSAGES ---
  const speakMessageText = (msgId: string, rawText: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      alert('Text-To-Speech is not supported on this browser.');
      return;
    }

    if (isSpeaking && activeAudioMsgId === msgId) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setActiveAudioMsgId(null);
      return;
    }

    window.speechSynthesis.cancel();

    // Clean formatting markers & action tags
    const textToSpeak = rawText
      .replace(/\[ACTION:[^\]]+\]/gi, '')
      .replace(/[*_#`~]/g, '')
      .replace(/🐸|💖|🌸|✨|🎵|💌|🐥|🧸|🌹|😊|🌧️|🌙/g, '');

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.rate = 0.95;
    utterance.pitch = 1.08; // Cute frog voice pitch

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find((v) => v.lang.startsWith('hi') || v.lang.startsWith('en-IN'))
      || voices.find((v) => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Serena')))
      || voices.find((v) => v.lang.startsWith('en'))
      || null;

    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
      setActiveAudioMsgId(msgId);
    };

    utterance.onend = () => {
      setIsSpeaking(false);
      setActiveAudioMsgId(null);
    };

    utterance.onerror = () => {
      setIsSpeaking(false);
      setActiveAudioMsgId(null);
    };

    window.speechSynthesis.speak(utterance);
  };

  // --- TEXT TO SPEECH FOR HANDWRITTEN LOVE LETTER ---
  const handleReadLoveLetterAloud = () => {
    triggerHaptic('success');
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      alert('Text-To-Speech is not supported on this browser.');
      return;
    }

    if (isSpeaking && activeAudioMsgId === 'love-letter-tts') {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setActiveAudioMsgId(null);
      return;
    }

    const loveLetter = giftSettings.loveLetter;
    if (!loveLetter || !loveLetter.pages || loveLetter.pages.length === 0) {
      const noLetterMsg: Message = {
        id: Date.now().toString(),
        sender: 'ai',
        text: '🐸 No handwritten love letter found! You can create one in Admin Panel > Love Letter tab! 💌',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, noLetterMsg]);
      return;
    }

    const fullText = loveLetter.pages
      .map((p, idx) => `Page ${idx + 1}. ${p.title ? p.title + '. ' : ''}${p.content}`)
      .join('. ');

    const finalSpeechText = `Dearest ${loveLetter.recipientName || giftSettings.listenerName || 'Love'}. A handwritten love letter from ${loveLetter.senderName || giftSettings.senderName || 'Your Mendhak'}. ${fullText}. With all my love forever.`;

    const utterance = new SpeechSynthesisUtterance(finalSpeechText);
    utterance.rate = 0.9;
    utterance.pitch = 1.05;

    const voices = window.speechSynthesis.getVoices();
    const sweetVoice = voices.find(
      (v) =>
        v.lang.startsWith('en') &&
        (v.name.includes('Natural') || v.name.includes('Samantha') || v.name.includes('Karen') || v.name.includes('Google') || v.name.includes('Serena'))
    ) || voices.find((v) => v.lang.startsWith('en')) || null;

    if (sweetVoice) utterance.voice = sweetVoice;

    utterance.onstart = () => {
      setIsSpeaking(true);
      setActiveAudioMsgId('love-letter-tts');
    };

    utterance.onend = () => {
      setIsSpeaking(false);
      setActiveAudioMsgId(null);
    };

    utterance.onerror = () => {
      setIsSpeaking(false);
      setActiveAudioMsgId(null);
    };

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);

    const ttsNotice: Message = {
      id: Date.now().toString(),
      sender: 'ai',
      text: `🗣️ **Reading Love Letter Aloud...**\n\n*"${loveLetter.title || 'My Dearest Love'}"* for ${loveLetter.recipientName || 'you'}.\n\nTap the speaker icon anytime to pause reading! 💕`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      category: 'tts',
    };
    setMessages((prev) => [...prev, ttsNotice]);
  };

  // --- SEND MESSAGE TO REAL GEMINI API ---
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

    try {
      const contextPayload = {
        listenerName: giftSettings.listenerName || 'Listener',
        senderName: giftSettings.senderName || 'Sender',
        currentStation: currentStation
          ? { name: currentStation.name, frequency: currentStation.frequency, host: currentStation.hostName }
          : null,
        currentTrack: currentTrack
          ? { title: currentTrack.title, artist: currentTrack.artist, mood: currentTrack.mood, duration: currentTrack.duration }
          : null,
        stations: stations.map((s) => ({
          name: s.name,
          frequency: s.frequency,
          host: s.hostName,
          playlist: (s.playlist || []).map((t) => ({
            id: t.id,
            title: t.title,
            artist: t.artist,
            mood: t.mood,
            genre: t.genre,
            duration: t.duration,
          })),
        })),
        loveLetterTitle: giftSettings.loveLetter?.title || 'Love Letter',
        loveLetterSnippet: giftSettings.loveLetter?.pages?.[0]?.content?.slice(0, 100) || '',
        localTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      let res: Response;
      try {
        console.log(`[Mendhak AI Client] Sending prompt to /api/mendhak-ai. Custom Key Provided: ${Boolean(activeApiKey)}`);
        res = await fetch('/api/mendhak-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: text.trim(),
            history: messages.map((m) => ({ sender: m.sender, text: m.text })),
            context: contextPayload,
            customApiKey: activeApiKey || undefined,
          }),
        });
      } catch (fetchErr: any) {
        console.error('[Mendhak AI Client] Network fetch error:', fetchErr);
        setIsTyping(false);
        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          text: `⚠️ **Server Connection Error**\n\nUnable to reach Mendhak AI server: ${fetchErr?.message || 'Network request failed'}. Please check your internet connection or server status.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, aiMsg]);
        triggerHaptic('double');
        return;
      }

      console.log(`[Mendhak AI Client] Response Status: ${res.status} ${res.statusText}`);

      // Read response as text first to safely check for empty response body and avoid "Unexpected end of JSON input"
      const responseText = await res.text();
      console.log(`[Mendhak AI Client] Raw Response Text (${responseText?.length || 0} chars):`, responseText);

      if (!responseText || !responseText.trim()) {
        setIsTyping(false);
        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          text: `⚠️ **Empty Response (HTTP ${res.status})**\n\nThe server returned an empty response body. Please check your Gemini API key in Settings ⚙️.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, aiMsg]);
        triggerHaptic('double');
        return;
      }

      let data: any = null;
      try {
        data = JSON.parse(responseText);
      } catch (jsonErr: any) {
        console.error('[Mendhak AI Client] JSON Parse Error:', jsonErr, 'Raw Text:', responseText);
        setIsTyping(false);
        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          text: `⚠️ **Invalid Server Response (HTTP ${res.status})**\n\nThe server returned non-JSON output:\n\`\`\`\n${responseText.slice(0, 300)}\n\`\`\``,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, aiMsg]);
        triggerHaptic('double');
        return;
      }

      setIsTyping(false);

      if (!res.ok) {
        const errMsg = data?.error || data?.message || `HTTP ${res.status} ${res.statusText}`;
        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          text: `⚠️ **Gemini API Error (HTTP ${res.status})**\n\n${errMsg}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, aiMsg]);
        triggerHaptic('double');
        return;
      }

      if (data && data.success && data.text) {
        let rawReply = data.text;
        let actionTrackQuery: string | null = null;

        // Check for action tag e.g. [ACTION:PLAY_SONG:xyz]
        const actionMatch = rawReply.match(/\[ACTION:PLAY_SONG:(.+?)\]/i);
        if (actionMatch) {
          actionTrackQuery = actionMatch[1].trim();
          rawReply = rawReply.replace(/\[ACTION:PLAY_SONG:.+?\]/gi, '').trim();
        }

        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          text: rawReply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        setMessages((prev) => [...prev, aiMsg]);
        triggerHaptic('success');

        // Auto-play song if recommended or requested
        if (actionTrackQuery) {
          console.log('[Mendhak AI Client] Auto-play triggered for track:', actionTrackQuery);
          window.dispatchEvent(
            new CustomEvent('mendhak_play_track', {
              detail: { query: actionTrackQuery },
            })
          );
          if (onStartListening) onStartListening();
        }

        // Auto-read aloud if enabled
        if (autoTts) {
          setTimeout(() => speakMessageText(aiMsg.id, rawReply), 300);
        }
      } else {
        const errDetail = data?.error || 'Gemini API key is not configured or server failed to respond.';
        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          text: `⚠️ **Gemini API Issue**\n\n${errDetail}\n\n*Tap ⚙️ Settings at the top right to verify or update your Gemini API key.*`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, aiMsg]);
        triggerHaptic('double');
      }
    } catch (err: any) {
      console.error('[Mendhak AI Client] Unexpected error:', err);
      setIsTyping(false);
      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: `⚠️ **Unexpected Error**\n\n${err?.message || 'An error occurred while processing your request'}.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMsg]);
      triggerHaptic('double');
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
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#FF6B8B] text-white text-[9px] flex items-center justify-center font-bold shadow-xs animate-pulse">
              💖
            </span>
          </div>

          <div className="absolute right-16 top-1/2 -translate-y-1/2 px-3 py-1 rounded-xl bg-white/95 border border-pink-200 shadow-md text-xs font-bold text-[#6D2E46] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none hidden sm:block">
            Mendhak AI 💬
          </div>
        </motion.button>
      </div>

      {/* 🌸 PASTEL CHAT WINDOW MODAL */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className={`fixed right-4 sm:right-5 z-[10000] w-[calc(100vw-2rem)] sm:w-[420px] max-h-[85vh] h-[590px] rounded-3xl bg-[#FFF8EE]/98 backdrop-blur-2xl border-2 border-white/90 shadow-2xl flex flex-col overflow-hidden transition-[bottom] duration-300 ease-in-out ${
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
                    Gemini Romantic Assistant 💖
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {/* Read Love Letter Aloud TTS Button */}
                <button
                  onClick={handleReadLoveLetterAloud}
                  className={`px-2 py-1 rounded-xl text-xs font-bold shadow-2xs flex items-center gap-1 transition-colors cursor-pointer ${
                    isSpeaking && activeAudioMsgId === 'love-letter-tts'
                      ? 'bg-[#FF6B8B] text-white animate-pulse'
                      : 'bg-white/80 hover:bg-white text-[#6D2E46] border border-pink-200'
                  }`}
                  title="Read Handwritten Love Letter Aloud"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#FF9A9A]" />
                  <span className="text-[10px] hidden xs:inline">Letter Aloud</span>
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
                    Mendhak AI is powered by <strong>Google Gemini 3.6 Flash</strong> via secure server route. Environment key is loaded automatically.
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
                      Leave empty to use server environment key.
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

                {/* Auto-TTS Toggle */}
                <div className="p-3.5 rounded-2xl bg-white border border-[#FFD6E7] shadow-2xs flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="font-bold text-[#6D2E46] text-xs flex items-center gap-1.5">
                      <Volume2 className="w-4 h-4 text-[#FF9A9A]" />
                      <span>Auto-Read AI Replies Aloud</span>
                    </span>
                    <p className="text-[10px] text-[#8B6B69]">
                      Automatically speak new Mendhak AI responses.
                    </p>
                  </div>
                  <button
                    onClick={handleToggleAutoTts}
                    className={`w-11 h-6 rounded-full transition-colors p-1 cursor-pointer flex items-center ${
                      autoTts ? 'bg-[#FF9A9A] justify-end' : 'bg-gray-200 justify-start'
                    }`}
                  >
                    <motion.div layout className="w-4 h-4 rounded-full bg-white shadow-md" />
                  </button>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FFF3B0]/60 border border-amber-200 text-[#6D2E46] space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    <Info className="w-4 h-4 text-amber-600" />
                    <span>Real Gemini AI Features</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-[#8B6B69]">
                    <li>Hindi, English & Hinglish automatic detection</li>
                    <li>Recommends & auto-plays playlist songs</li>
                    <li>Generates custom love letters, poems & captions</li>
                    <li>Saves conversation history in local storage</li>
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
            {/* QUICK MOOD CHIPS */}
            <div className="p-2 bg-white/50 border-b border-[#FFD6E7]/50 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
              <span className="text-[10px] font-bold text-[#8B6B69] shrink-0 ml-1">Prompts:</span>
              <button
                onClick={() => handleSendMessage('Recommend a happy upbeat song from Mendhak FM playlist! 😊')}
                className="px-2.5 py-1 rounded-full bg-[#FFF3B0] hover:bg-[#FFE57F] text-[#6D2E46] text-[10px] font-bold border border-amber-200 whitespace-nowrap cursor-pointer transition-transform active:scale-95"
              >
                😊 Happy Song
              </button>
              <button
                onClick={() => handleSendMessage('Recommend a romantic song for rainy weather and play it 🌧️')}
                className="px-2.5 py-1 rounded-full bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] text-[10px] font-bold border border-sky-200 whitespace-nowrap cursor-pointer transition-transform active:scale-95"
              >
                🌧️ Rain Romance
              </button>
              <button
                onClick={() => handleSendMessage('Mujhe ek pyaari romantic Hinglish shayari likho 💕')}
                className="px-2.5 py-1 rounded-full bg-[#FFD6E7] hover:bg-[#FFB7D5] text-[#6D2E46] text-[10px] font-bold border border-pink-200 whitespace-nowrap cursor-pointer transition-transform active:scale-95"
              >
                🌹 Hinglish Shayari
              </button>
              <button
                onClick={() => handleSendMessage('Write a sweet romantic love letter for my special one 💌')}
                className="px-2.5 py-1 rounded-full bg-[#F3E8FF] hover:bg-[#E9D5FF] text-[#6B21A8] text-[10px] font-bold border border-purple-200 whitespace-nowrap cursor-pointer transition-transform active:scale-95"
              >
                💌 Love Letter
              </button>
            </div>

            {/* CHAT MESSAGES BODY */}
            <div className="flex-1 p-3.5 overflow-y-auto space-y-3 font-sans text-xs">
              {messages.map((msg) => {
                const cleanText = msg.text.replace(/\[ACTION:[^\]]+\]/gi, '').trim();
                return (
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
                      <div className="whitespace-pre-wrap">{cleanText}</div>

                      <div className="flex items-center justify-between gap-2 mt-1.5 pt-1 border-t border-black/5 text-[9px] opacity-70">
                        <span>{msg.timestamp}</span>
                        {msg.sender === 'ai' && (
                          <div className="flex items-center gap-1.5">
                            {/* Read Aloud Button */}
                            <button
                              onClick={() => speakMessageText(msg.id, msg.text)}
                              className={`hover:opacity-100 flex items-center gap-0.5 cursor-pointer ${
                                isSpeaking && activeAudioMsgId === msg.id ? 'text-[#FF6B8B] font-bold animate-pulse' : ''
                              }`}
                              title="Read response aloud"
                            >
                              <Volume2 className="w-3 h-3" />
                              <span>{isSpeaking && activeAudioMsgId === msg.id ? 'Speaking' : 'Speak'}</span>
                            </button>

                            {/* Copy Button */}
                            <button
                              onClick={() => handleCopyText(msg.id, msg.text)}
                              className="hover:opacity-100 flex items-center gap-0.5 cursor-pointer"
                              title="Copy text"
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
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}

              {/* Animated Typing Indicator */}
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
                    <span className="text-[11px] font-bold text-[#8B6B69]">Mendhak AI is thinking...</span>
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

            {/* CHAT INPUT FORM */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="p-3 bg-white/80 border-t border-[#FFD6E7] flex items-center gap-2"
            >
              {/* Voice Input Button */}
              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`w-9 h-9 rounded-2xl flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer shrink-0 ${
                  isListening
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'bg-[#FFF3B0] text-[#6D2E46] hover:bg-[#FFE57F] border border-amber-200'
                }`}
                title={isListening ? 'Listening... Tap to stop' : 'Voice Input (Speech to Text)'}
              >
                {isListening ? <Mic className="w-4 h-4 animate-bounce" /> : <Mic className="w-4 h-4 text-[#8B6B69]" />}
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={isListening ? "Listening... Speak now 🎙️" : "Ask Mendhak AI in Hindi, Hinglish, English..."}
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
