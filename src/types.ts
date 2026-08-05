export interface Track {
  id: string;
  title: string;
  artist: string;
  duration: string;
  genre: string;
  mood: string;
  bpm: number;
  baseNotes: number[]; // Frequencies for Web Audio synthesizer arpeggios
  audioUrl?: string; // Custom uploaded audio MP3 data URL or file URL
  fileSize?: string; // Formatted file size e.g. "4.25 MB"
  rainVolume?: number;
  vinylVolume?: number;
  coverArtUrl?: string; // Album Cover image URL or base64 data URL
}

export interface RadioStation {
  id: string;
  frequency: number; // e.g. 88.5, 94.3, 98.7, 101.2, 107.9
  name: string;
  tagline: string;
  hostName: string;
  hostAvatar: string;
  themeColor: string; // Tailwind color class or hex
  bgGradient: string;
  voiceNote?: {
    title: string;
    transcript: string;
    audioUrl?: string;
    audioEffect?: string;
  };
  secretLetter?: {
    title: string;
    content: string;
    pSNote?: string;
  };
  playlist: Track[];
}

export interface MemoryMoment {
  id: string;
  title: string;
  date: string;
  description: string;
  emoji: string;
  imageUrl?: string;
}

export interface LoveLetterPage {
  id: string;
  title?: string;
  content: string;
  illustrationEmoji?: string;
}

export interface LoveLetterData {
  title: string;
  subtitle?: string;
  senderName: string;
  recipientName: string;
  dateStr?: string;
  pages: LoveLetterPage[];
  psNote?: string;
  bgMusicPreset?: 'soft_piano' | 'gentle_chimes' | 'lofi_breeze' | 'none';
  sealEmoji?: string;
  fontStyle?: 'romantic_handwritten' | 'classic_serif' | 'cozy_script';
}

export interface GiftSettings {
  listenerName: string;
  senderName: string;
  customHeader: string;
  customSecretMessage: string;
  anniversaryDate: string;
  loveLetter?: LoveLetterData;
}

export interface RJVoiceClips {
  introAudioUrl?: string;
  introTranscript?: string;
  betweenSongClips: { id: string; title: string; audioUrl?: string; transcript: string }[];
  endingAudioUrl?: string;
  endingTranscript?: string;
}

export interface RadioConfig {
  stationName: string;
  subtitle: string;
  welcomeMessage: string;
  endingMessage: string;
  onAirText: string;
  welcomeSentences: string[];
  adminPassword?: string;
}

export interface AppearanceConfig {
  bgColorScheme: string; // 'cream-pastel' | 'twilight-rose' | 'sunset-gold' | 'mint-soft'
  emojiDensity: 'low' | 'medium' | 'high';
  enableRain: boolean;
  enableSparkles: boolean;
  animationSpeed?: 'slow' | 'normal' | 'fast';
  bgImageUrl?: string;
  radioArtworkUrl?: string;
}

export interface EmotionalMessageItem {
  id: string;
  title: string;
  quote: string;
  subtext: string;
  triggerAfterSongIndex: number;
}

export interface HiddenStationNote {
  id: string;
  stationId: string; // Station ID (e.g. 'st-1', 'st-2') or 'all'
  stationName?: string;
  stationFrequency?: number;
  authorName: string;
  message: string;
  hint?: string;
  iconStyle?: 'envelope' | 'heart' | 'key' | 'clover' | 'star' | 'sparkle' | 'frog';
  createdAt: string;
  likesCount?: number;
}

export interface SongRequest {
  id?: string;
  title: string;
  artist: string;
  listenerName?: string;
  dedication?: string;
  status: 'pending' | 'approved' | 'rejected' | 'played';
  createdAt: string;
}

