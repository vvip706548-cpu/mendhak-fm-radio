import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Music,
  MessageSquare,
  Mic,
  Radio,
  Palette,
  Lock,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Play,
  Pause,
  Upload,
  Check,
  Edit3,
  Sparkles,
  Save,
  Volume2,
  LayoutDashboard,
  Image,
  Heart,
  BookOpen,
  BarChart2,
  Calendar,
  Clock,
  Headphones,
  ListMusic,
  HardDrive,
  TrendingUp,
  Server,
  RefreshCw,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Search
} from 'lucide-react';
import { runCriticalDataRecovery, RecoveryReport } from '../utils/dataRecovery';
import {
  RadioStation,
  Track,
  EmotionalMessageItem,
  RJVoiceClips,
  RadioConfig,
  AppearanceConfig,
  GiftSettings,
  LoveLetterData,
  LoveLetterPage,
  SongRequest,
} from '../types';
import { DEFAULT_GIFT_SETTINGS, DEFAULT_LOVE_LETTER } from '../data/radioData';
import { LoveLetterModal } from './LoveLetterModal';
import { MendhakFMIllustration } from './MendhakFMIllustration';
import { audioSynth } from '../utils/audioSynth';
import {
  uploadRadioAsset,
  uploadRadioAssetWithProgress,
  publishBroadcastToFirestore,
  subscribeToSongRequests,
  updateSongRequestStatus,
  deleteSongRequest,
  bulkUploadSongsToFirebase,
  uploadSongToFirebaseStorageAndFirestore,
  deleteSongFromFirestore,
} from '../lib/firebase';
import { saveAudioBlob } from '../utils/audioStorage';

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  stations: RadioStation[];
  onSaveStations: (stations: RadioStation[]) => void;
  messages: EmotionalMessageItem[];
  onSaveMessages: (messages: EmotionalMessageItem[]) => void;
  rjVoices: RJVoiceClips;
  onSaveRjVoices: (rjVoices: RJVoiceClips) => void;
  radioConfig: RadioConfig;
  onSaveRadioConfig: (config: RadioConfig) => void;
  appearanceConfig: AppearanceConfig;
  onSaveAppearanceConfig: (config: AppearanceConfig) => void;
  giftSettings?: GiftSettings;
  onSaveGiftSettings?: (settings: GiftSettings) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  isOpen,
  onClose,
  stations,
  onSaveStations,
  messages,
  onSaveMessages,
  rjVoices,
  onSaveRjVoices,
  radioConfig,
  onSaveRadioConfig,
  appearanceConfig,
  onSaveAppearanceConfig,
  giftSettings,
  onSaveGiftSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'stats' | 'requests' | 'recovery' | 'songs' | 'messages' | 'rj' | 'radio' | 'appearance' | 'letter' | 'artwork' | 'security'>('dashboard');
  const [selectedStationIndex, setSelectedStationIndex] = useState(0);

  // Recovery State
  const [isRecovering, setIsRecovering] = useState(false);
  const [recoveryReport, setRecoveryReport] = useState<RecoveryReport | null>(() => {
    try {
      const saved = localStorage.getItem('mendhak_recovery_report');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const handleRunRecovery = async () => {
    setIsRecovering(true);
    try {
      const { updatedStations, report } = await runCriticalDataRecovery(draftStations, (updated) => {
        setDraftStations(updated);
        onSaveStations(updated);
      });
      setDraftStations(updatedStations);
      setRecoveryReport(report);
      audioSynth.playChimeEffect();
    } catch (err) {
      console.error('Data Recovery error:', err);
    } finally {
      setIsRecovering(false);
    }
  };

  // Listener Song Requests state
  const [requestsList, setRequestsList] = useState<SongRequest[]>([]);
  const [requestFilter, setRequestFilter] = useState<'all' | 'pending' | 'approved' | 'played' | 'rejected'>('all');

  // Real-time Song Requests Subscription
  React.useEffect(() => {
    if (isOpen) {
      const unsubscribe = subscribeToSongRequests((items) => {
        setRequestsList(items);
      });
      return () => unsubscribe();
    }
  }, [isOpen]);

  // Draft states - Nothing changes for listeners until Admin clicks "Publish Broadcast"
  const [draftStations, setDraftStations] = useState<RadioStation[]>(stations);
  const [draftMessages, setDraftMessages] = useState<EmotionalMessageItem[]>(messages);
  const [draftRjVoices, setDraftRjVoices] = useState<RJVoiceClips>(rjVoices);
  const [draftRadioConfig, setDraftRadioConfig] = useState<RadioConfig>(radioConfig);
  const [draftAppearanceConfig, setDraftAppearanceConfig] = useState<AppearanceConfig>(appearanceConfig);
  const [draftGiftSettings, setDraftGiftSettings] = useState<GiftSettings>(() => {
    return giftSettings || DEFAULT_GIFT_SETTINGS;
  });

  const [isPreviewLetterOpen, setIsPreviewLetterOpen] = useState(false);

  // Sync draft states when modal opens
  React.useEffect(() => {
    if (isOpen) {
      setDraftStations(stations);
      setDraftMessages(messages);
      setDraftRjVoices(rjVoices);
      setDraftRadioConfig(radioConfig);
      setDraftAppearanceConfig(appearanceConfig);
      setDraftGiftSettings(giftSettings || DEFAULT_GIFT_SETTINGS);
    }
  }, [isOpen, stations, messages, rjVoices, radioConfig, appearanceConfig, giftSettings]);

  // Published notification banner
  const [isPublishedNotice, setIsPublishedNotice] = useState(false);

  // Audio Preview State
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  // Broadcast Live Preview State
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);

  // Song Library Search State
  const [songSearchQuery, setSongSearchQuery] = useState('');

  // Playlist Builder State
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistFreq, setNewPlaylistFreq] = useState('95.5');

  // Password Edit State
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [passwordSavedNotice, setPasswordSavedNotice] = useState(false);

  // New Song Form State
  const [newSongTitle, setNewSongTitle] = useState('');
  const [newSongArtist, setNewSongArtist] = useState('');
  const [newSongDuration, setNewSongDuration] = useState('3:30');
  const [newSongMood, setNewSongMood] = useState('Romantic & Calm');
  const [newSongAudioUrl, setNewSongAudioUrl] = useState<string | null>(null);
  const [newSongCoverArtUrl, setNewSongCoverArtUrl] = useState<string | null>(null);
  const [newSongFileSize, setNewSongFileSize] = useState<string | null>(null);
  const [isUploadingSong, setIsUploadingSong] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStatusMessage, setUploadStatusMessage] = useState<string | null>(null);

  // Edit Song State
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [editSongTitle, setEditSongTitle] = useState('');
  const [editSongArtist, setEditSongArtist] = useState('');
  const [editSongDuration, setEditSongDuration] = useState('');
  const [editSongMood, setEditSongMood] = useState('');
  const [editSongCoverArtUrl, setEditSongCoverArtUrl] = useState<string | null>(null);

  // New Message Form State
  const [newMessageTitle, setNewMessageTitle] = useState('');
  const [newMessageQuote, setNewMessageQuote] = useState('');
  const [newMessageSubtext, setNewMessageSubtext] = useState('');
  const [newMessageTriggerIndex, setNewMessageTriggerIndex] = useState(0);

  // Edit Message State
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editMessageTitle, setEditMessageTitle] = useState('');
  const [editMessageQuote, setEditMessageQuote] = useState('');
  const [editMessageSubtext, setEditMessageSubtext] = useState('');
  const [editMessageTriggerIndex, setEditMessageTriggerIndex] = useState(0);

  // New Between-Song RJ Clip Form
  const [newRJTitle, setNewRJTitle] = useState('');
  const [newRJTranscript, setNewRJTranscript] = useState('');
  const [newRJAudioUrl, setNewRJAudioUrl] = useState<string | null>(null);

  if (!isOpen) return null;

  // Publish Broadcast Handler
  const handlePublishBroadcast = async () => {
    onSaveStations(draftStations);
    onSaveMessages(draftMessages);
    onSaveRjVoices(draftRjVoices);
    onSaveRadioConfig(draftRadioConfig);
    onSaveAppearanceConfig(draftAppearanceConfig);
    if (onSaveGiftSettings) {
      onSaveGiftSettings(draftGiftSettings);
    }

    await publishBroadcastToFirestore({
      stations: draftStations,
      messages: draftMessages,
      rjVoices: draftRjVoices,
      radioConfig: draftRadioConfig,
      appearanceConfig: draftAppearanceConfig,
      giftSettings: draftGiftSettings,
    });

    // Update broadcast stats in localStorage
    try {
      const currentCount = parseInt(localStorage.getItem('mendhak_broadcast_count') || '14', 10);
      localStorage.setItem('mendhak_broadcast_count', (currentCount + 1).toString());
      const nowStr = new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
      localStorage.setItem('mendhak_last_published_date', nowStr);
    } catch {
      // ignore
    }

    audioSynth.playChimeEffect();
    setIsPublishedNotice(true);
    setTimeout(() => setIsPublishedNotice(false), 3500);
  };

  // Audio Preview helper
  const handleTogglePreview = (url: string) => {
    if (previewAudioUrl === url && isPlayingPreview) {
      if (audioRef.current) audioRef.current.pause();
      setIsPlayingPreview(false);
    } else {
      setPreviewAudioUrl(url);
      setIsPlayingPreview(true);
      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.play().catch((err) => console.log('Preview playback:', err));
        }
      }, 100);
    }
  };

  // Upload Audio/Media Asset to Firebase Storage with Fallback Helper
  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    folder: 'song' | 'intro' | 'messages' | 'endings' | 'artwork',
    callback: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const url = await uploadRadioAsset(file, folder);
      callback(url);
      audioSynth.playChimeEffect();
    } catch (err) {
      console.error('Asset upload error:', err);
    }
  };

  // Dedicated MP3 File Upload Handler with Support for Bulk Upload of Unlimited Songs
  const handleSongFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    setIsUploadingSong(true);
    setUploadProgress(0);
    setUploadStatusMessage(`Preparing bulk upload for ${files.length} song(s) to Firebase Storage & Firestore...`);

    const currentPlaylistLen = draftStations[selectedStationIndex]?.playlist.length || 0;

    try {
      const { successfulTracks, failedFiles } = await bulkUploadSongsToFirebase(
        files,
        currentPlaylistLen,
        (currentIdx, totalFiles, filePct, currentFileName, statusMsg) => {
          const overallPct = Math.round(((currentIdx + filePct / 100) / totalFiles) * 100);
          setUploadProgress(overallPct);
          setUploadStatusMessage(`[${currentIdx + 1}/${totalFiles}] ${statusMsg}`);
        }
      );

      setIsUploadingSong(false);
      setUploadProgress(100);

      if (successfulTracks.length > 0) {
        // Automatically create and append song to Song Library / Playlist
        const updatedStations = JSON.parse(JSON.stringify(draftStations));
        const targetStation = updatedStations[selectedStationIndex] || updatedStations[0];
        if (!targetStation.playlist) {
          targetStation.playlist = [];
        }

        for (const track of successfulTracks) {
          const exists = targetStation.playlist.some((t: Track) => t.id === track.id || t.audioUrl === track.audioUrl);
          if (!exists) {
            targetStation.playlist.push(track);
          }
        }

        setDraftStations(updatedStations);
        onSaveStations(updatedStations);
        audioSynth.playChimeEffect();

        if (successfulTracks.length === 1) {
          const singleTrack = successfulTracks[0];
          setNewSongTitle(singleTrack.title);
          setNewSongArtist(singleTrack.artist);
          setNewSongDuration(typeof singleTrack.duration === 'string' ? singleTrack.duration : '3:30');
          if (singleTrack.audioUrl) setNewSongAudioUrl(singleTrack.audioUrl);
          if (singleTrack.coverArtUrl) setNewSongCoverArtUrl(singleTrack.coverArtUrl);
          if (singleTrack.fileSize) setNewSongFileSize(singleTrack.fileSize);
        }
      }

      if (failedFiles.length > 0) {
        setUploadStatusMessage(`Upload warning: ${failedFiles.length} file(s) failed. Existing playlist remains safe.`);
        alert(`Upload finished: ${successfulTracks.length} song(s) uploaded successfully. ${failedFiles.length} file(s) failed (${failedFiles.join(', ')}). Your existing playlist was not deleted.`);
      } else {
        setUploadStatusMessage(`✓ Upload Complete! Saved ${successfulTracks.length} song(s) to Firebase Storage and Firestore.`);
      }
    } catch (err) {
      console.error('MP3 upload error:', err);
      setIsUploadingSong(false);
      setUploadProgress(0);
      setUploadStatusMessage('Upload failed. Your existing playlist remains safe and unchanged.');
      alert('Upload failed. Your existing playlist was not modified.');
    }

    e.target.value = '';
  };

  // Add Song to Current Station Playlist (Form submission for extra edits)
  const handleAddSong = (e: React.FormEvent) => {
    e.preventDefault();

    if (!newSongTitle.trim()) {
      alert('Please enter a song title or upload an MP3 file.');
      return;
    }

    if (!newSongAudioUrl) {
      alert('Please select and upload an MP3 file first.');
      return;
    }

    const updatedStations = JSON.parse(JSON.stringify(draftStations));
    const targetStation = updatedStations[selectedStationIndex] || updatedStations[0];
    if (!targetStation.playlist) {
      targetStation.playlist = [];
    }

    // Check if song with audioUrl is already in playlist
    const existingIndex = targetStation.playlist.findIndex((t: Track) => t.audioUrl === newSongAudioUrl);
    
    if (existingIndex >= 0) {
      // Update metadata
      targetStation.playlist[existingIndex].title = newSongTitle.trim();
      targetStation.playlist[existingIndex].artist = newSongArtist.trim() || 'Custom Artist';
      targetStation.playlist[existingIndex].duration = newSongDuration || '3:30';
      targetStation.playlist[existingIndex].mood = newSongMood || 'Cozy & Chill';
      targetStation.playlist[existingIndex].fileSize = newSongFileSize || undefined;
      targetStation.playlist[existingIndex].coverArtUrl = newSongCoverArtUrl || targetStation.playlist[existingIndex].coverArtUrl;
    } else {
      // Add new track
      const newTrack: Track = {
        id: `track-${Date.now()}`,
        title: newSongTitle.trim(),
        artist: newSongArtist.trim() || 'Custom Artist',
        duration: newSongDuration || '3:30',
        fileSize: newSongFileSize || undefined,
        genre: 'Uploaded MP3',
        mood: newSongMood || 'Cozy & Chill',
        bpm: 80,
        baseNotes: [261.63, 329.63, 392.00],
        audioUrl: newSongAudioUrl,
        coverArtUrl: newSongCoverArtUrl || undefined,
      };
      targetStation.playlist.push(newTrack);
    }

    setDraftStations(updatedStations);
    onSaveStations(updatedStations);

    // Reset Form & Upload Status
    setNewSongTitle('');
    setNewSongArtist('');
    setNewSongDuration('3:30');
    setNewSongAudioUrl(null);
    setNewSongCoverArtUrl(null);
    setNewSongFileSize(null);
    setUploadProgress(null);
    setUploadStatusMessage('✓ Song saved to Song Library & Playlist!');
    audioSynth.playChimeEffect();
  };

  // Edit / Rename Song
  const handleStartEditSong = (track: Track) => {
    setEditingTrackId(track.id);
    setEditSongTitle(track.title);
    setEditSongArtist(track.artist);
    setEditSongDuration(track.duration);
    setEditSongMood(track.mood);
    setEditSongCoverArtUrl(track.coverArtUrl || null);
  };

  const handleSaveEditSong = (stationIdx: number, trackIdx: number) => {
    const updatedStations = JSON.parse(JSON.stringify(draftStations));
    const track = updatedStations[stationIdx].playlist[trackIdx];
    track.title = editSongTitle;
    track.artist = editSongArtist;
    track.duration = editSongDuration;
    track.mood = editSongMood;
    track.coverArtUrl = editSongCoverArtUrl || undefined;
    setDraftStations(updatedStations);
    setEditingTrackId(null);
    audioSynth.playChimeEffect();
  };

  // Delete Song
  const handleDeleteSong = async (stationIdx: number, trackIdx: number) => {
    const updated = JSON.parse(JSON.stringify(draftStations));
    const targetStation = updated[stationIdx];
    if (targetStation && targetStation.playlist[trackIdx]) {
      const trackToDelete = targetStation.playlist[trackIdx];
      if (trackToDelete.id) {
        await deleteSongFromFirestore(trackToDelete.id).catch(() => {});
      }
      targetStation.playlist.splice(trackIdx, 1);
      setDraftStations(updated);
      onSaveStations(updated);
    }
  };

  // Reorder Song
  const handleMoveSong = (stationIdx: number, trackIdx: number, direction: 'up' | 'down') => {
    const updated = JSON.parse(JSON.stringify(draftStations));
    const playlist = updated[stationIdx].playlist;
    const targetIdx = direction === 'up' ? trackIdx - 1 : trackIdx + 1;

    if (targetIdx < 0 || targetIdx >= playlist.length) return;

    const temp = playlist[trackIdx];
    playlist[trackIdx] = playlist[targetIdx];
    playlist[targetIdx] = temp;

    setDraftStations(updated);
  };

  // Playlist Builder Handlers
  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;

    const newStation: RadioStation = {
      id: `st-${Date.now()}`,
      name: newPlaylistName.trim(),
      frequency: parseFloat(newPlaylistFreq) || 98.5,
      tagline: 'Custom Mendhak FM Station',
      hostName: 'Host Mendhak',
      hostAvatar: '🐸',
      themeColor: '#FF9A9A',
      bgGradient: 'from-[#FFD6E7] via-[#FFF3B0] to-[#D8F3DC]',
      playlist: [
        {
          id: `t-${Date.now()}`,
          title: 'Opening Ambient Melody',
          artist: 'Mendhak Studio',
          duration: '3:20',
          genre: 'Acoustic Chill',
          mood: 'Peaceful',
          bpm: 65,
          baseNotes: [261.63, 329.63, 392.00]
        }
      ]
    };

    setDraftStations([...draftStations, newStation]);
    setNewPlaylistName('');
    setSelectedStationIndex(draftStations.length);
    audioSynth.playChimeEffect();
  };

  const handleDuplicatePlaylist = (idx: number) => {
    const target = draftStations[idx];
    if (!target) return;

    const dupStation: RadioStation = {
      ...JSON.parse(JSON.stringify(target)),
      id: `st-${Date.now()}`,
      name: `${target.name} (Copy)`,
      frequency: parseFloat((target.frequency + 0.4).toFixed(1)),
    };

    setDraftStations([...draftStations, dupStation]);
    setSelectedStationIndex(draftStations.length);
    audioSynth.playChimeEffect();
  };

  const handleDeletePlaylist = (idx: number) => {
    if (draftStations.length <= 1) {
      alert("At least one broadcast playlist station must remain active!");
      return;
    }
    const updated = draftStations.filter((_, i) => i !== idx);
    setDraftStations(updated);
    setSelectedStationIndex(0);
  };

  // Add Emotional Message
  const handleAddMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageTitle.trim() || !newMessageQuote.trim()) return;

    const newItem: EmotionalMessageItem = {
      id: `msg-${Date.now()}`,
      title: newMessageTitle.trim(),
      quote: newMessageQuote.trim(),
      subtext: newMessageSubtext.trim() || 'Transitioning with love...',
      triggerAfterSongIndex: newMessageTriggerIndex,
    };

    setDraftMessages([...draftMessages, newItem]);
    setNewMessageTitle('');
    setNewMessageQuote('');
    setNewMessageSubtext('');
    audioSynth.playChimeEffect();
  };

  // Edit Emotional Message
  const handleStartEditMessage = (msg: EmotionalMessageItem) => {
    setEditingMessageId(msg.id);
    setEditMessageTitle(msg.title);
    setEditMessageQuote(msg.quote);
    setEditMessageSubtext(msg.subtext);
    setEditMessageTriggerIndex(msg.triggerAfterSongIndex);
  };

  const handleSaveEditMessage = (id: string) => {
    setDraftMessages(
      draftMessages.map((m) =>
        m.id === id
          ? {
              ...m,
              title: editMessageTitle,
              quote: editMessageQuote,
              subtext: editMessageSubtext,
              triggerAfterSongIndex: editMessageTriggerIndex,
            }
          : m
      )
    );
    setEditingMessageId(null);
    audioSynth.playChimeEffect();
  };

  // Delete Emotional Message
  const handleDeleteMessage = (id: string) => {
    setDraftMessages(draftMessages.filter((m) => m.id !== id));
  };

  // Add Between-Song RJ Clip
  const handleAddRJClip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRJTitle.trim() || !newRJTranscript.trim()) return;

    const updatedClips = [
      ...draftRjVoices.betweenSongClips,
      {
        id: `rj-${Date.now()}`,
        title: newRJTitle.trim(),
        transcript: newRJTranscript.trim(),
        audioUrl: newRJAudioUrl || undefined,
      },
    ];

    setDraftRjVoices({
      ...draftRjVoices,
      betweenSongClips: updatedClips,
    });

    setNewRJTitle('');
    setNewRJTranscript('');
    setNewRJAudioUrl(null);
    audioSynth.playChimeEffect();
  };

  // Delete RJ Clip
  const handleDeleteRJClip = (id: string) => {
    setDraftRjVoices({
      ...draftRjVoices,
      betweenSongClips: draftRjVoices.betweenSongClips.filter((c) => c.id !== id),
    });
  };

  // Save New Password
  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPasswordInput.trim()) return;

    setDraftRadioConfig({ ...draftRadioConfig, adminPassword: newPasswordInput.trim() });
    setNewPasswordInput('');
    setPasswordSavedNotice(true);
    setTimeout(() => setPasswordSavedNotice(false), 3000);
  };

  // Love Letter Admin Helper Functions
  const handleUpdateLetterField = (field: keyof LoveLetterData, value: unknown) => {
    const currentLetter = draftGiftSettings.loveLetter || DEFAULT_LOVE_LETTER;
    setDraftGiftSettings({
      ...draftGiftSettings,
      loveLetter: {
        ...currentLetter,
        [field]: value,
      },
    });
  };

  const handleAddLetterPage = () => {
    const currentLetter = draftGiftSettings.loveLetter || DEFAULT_LOVE_LETTER;
    const newPage: LoveLetterPage = {
      id: `page-${Date.now()}`,
      title: `Page ${currentLetter.pages.length + 1}`,
      content: 'Write your heartfelt message here...',
      illustrationEmoji: '💖',
    };
    handleUpdateLetterField('pages', [...currentLetter.pages, newPage]);
    audioSynth.playChimeEffect();
  };

  const handleUpdateLetterPage = (index: number, pageField: keyof LoveLetterPage, value: string) => {
    const currentLetter = draftGiftSettings.loveLetter || DEFAULT_LOVE_LETTER;
    const updatedPages = currentLetter.pages.map((p, idx) => {
      if (idx === index) {
        return { ...p, [pageField]: value };
      }
      return p;
    });
    handleUpdateLetterField('pages', updatedPages);
  };

  const handleDeleteLetterPage = (index: number) => {
    const currentLetter = draftGiftSettings.loveLetter || DEFAULT_LOVE_LETTER;
    if (currentLetter.pages.length <= 1) {
      alert('The letter must have at least one page!');
      return;
    }
    const updatedPages = currentLetter.pages.filter((_, idx) => idx !== index);
    handleUpdateLetterField('pages', updatedPages);
  };

  const handleMoveLetterPage = (index: number, dir: 'up' | 'down') => {
    const currentLetter = draftGiftSettings.loveLetter || DEFAULT_LOVE_LETTER;
    const targetIdx = dir === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= currentLetter.pages.length) return;

    const pagesCopy = [...currentLetter.pages];
    const temp = pagesCopy[index];
    pagesCopy[index] = pagesCopy[targetIdx];
    pagesCopy[targetIdx] = temp;
    handleUpdateLetterField('pages', pagesCopy);
  };

  // --- STATS COMPUTATION & HELPERS ---
  const totalSongs = draftStations.reduce((sum, s) => sum + (s.playlist ? s.playlist.length : 0), 0);

  const broadcastCount = (() => {
    try {
      const saved = localStorage.getItem('mendhak_broadcast_count');
      if (saved) return parseInt(saved, 10);
    } catch {
      // ignore
    }
    return 14; // default initial broadcast count
  })();

  const lastPublishedDate = (() => {
    try {
      const saved = localStorage.getItem('mendhak_last_published_date');
      if (saved) return saved;
    } catch {
      // ignore
    }
    return 'Aug 4, 2026, 12:10 AM';
  })();

  const totalListeningSeconds = (() => {
    try {
      const saved = localStorage.getItem('mendhak_total_listening_seconds');
      if (saved) return parseInt(saved, 10);
    } catch {
      // ignore
    }
    return 8420; // default ~2h 20m
  })();

  const formatDurationFormatted = (totalSecs: number): string => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (hrs > 0) {
      return `${hrs}h ${mins}m ${secs}s`;
    }
    return `${mins}m ${secs}s`;
  };

  const playlistDurationSeconds = draftStations.reduce((sum, st) => {
    let stationSecs = 0;
    (st.playlist || []).forEach((tr) => {
      if (tr.duration) {
        const parts = tr.duration.split(':');
        if (parts.length === 2) {
          stationSecs += (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
        } else if (parts.length === 3) {
          stationSecs += (parseInt(parts[0], 10) || 0) * 3600 + (parseInt(parts[1], 10) || 0) * 60 + (parseInt(parts[2], 10) || 0);
        } else {
          stationSecs += 210;
        }
      } else {
        stationSecs += 210;
      }
    });
    return sum + stationSecs;
  }, 0);

  const calculateStorageUsedMB = (): string => {
    let totalBytes = 0;
    draftStations.forEach((st) => {
      (st.playlist || []).forEach((tr) => {
        if (tr.audioUrl) {
          totalBytes += tr.audioUrl.length;
        } else if (tr.fileSize) {
          const match = tr.fileSize.match(/([\d.]+)\s*MB/i);
          if (match) {
            totalBytes += parseFloat(match[1]) * 1024 * 1024;
          }
        }
        if (tr.coverArtUrl) {
          totalBytes += tr.coverArtUrl.length;
        }
      });
    });

    (draftRjVoices.betweenSongClips || []).forEach((clip) => {
      if (clip.audioUrl) {
        totalBytes += clip.audioUrl.length;
      }
    });

    const baseOverhead = 14.2 * 1024 * 1024;
    const mb = ((totalBytes + baseOverhead) / (1024 * 1024)).toFixed(1);
    return `${mb} MB`;
  };

  const getLatestUploadedSong = () => {
    let latestTrack: Track | null = null;
    let stationName = '';

    for (const st of draftStations) {
      const uploadedTracks = (st.playlist || []).filter((tr) => tr.audioUrl || tr.fileSize);
      if (uploadedTracks.length > 0) {
        latestTrack = uploadedTracks[uploadedTracks.length - 1];
        stationName = st.name;
      }
    }

    if (!latestTrack && draftStations.length > 0 && draftStations[0].playlist.length > 0) {
      latestTrack = draftStations[0].playlist[draftStations[0].playlist.length - 1];
      stationName = draftStations[0].name;
    }

    if (!latestTrack) return null;

    return {
      title: latestTrack.title,
      artist: latestTrack.artist,
      stationName,
      duration: latestTrack.duration || '3:30',
      fileSize: latestTrack.fileSize || '4.2 MB',
      coverArtUrl: latestTrack.coverArtUrl,
    };
  };

  const latestSong = getLatestUploadedSong();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-md overflow-y-auto">
      {/* Hidden HTML5 Audio element for audio previews */}
      <audio
        ref={audioRef}
        src={previewAudioUrl || undefined}
        onEnded={() => setIsPlayingPreview(false)}
      />

      <motion.div
        className="w-full max-w-2xl bg-white rounded-3xl border border-white/80 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
      >
        {/* Header Bar */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#FF9A9A] via-[#FFBBD5] to-[#FFD6E7] text-white flex items-center justify-between shadow-xs relative">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 animate-pulse" />
            <div>
              <h2 className="text-base font-bold font-serif-love tracking-wide">
                Mendhak FM Private Station Vault & Admin Control
              </h2>
              <p className="text-[10px] opacity-90">Secret Admin Mode • Draft Changes</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPreviewModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white/30 hover:bg-white/40 text-white font-bold text-xs cursor-pointer shadow-xs transition-transform active:scale-95 flex items-center gap-1.5"
              title="Preview Live Broadcast Sequence"
            >
              <Play className="w-3.5 h-3.5 text-white" />
              <span>Preview Broadcast</span>
            </button>

            <button
              onClick={handlePublishBroadcast}
              className="px-3 py-1.5 rounded-xl bg-white text-[#6D2E46] font-bold text-xs hover:bg-pink-50 cursor-pointer shadow-sm transition-transform active:scale-95 flex items-center gap-1.5"
            >
              <Radio className="w-3.5 h-3.5 text-[#FF9A9A]" />
              <span>📻 Publish Broadcast</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Published Success Notification Banner */}
        <AnimatePresence>
          {isPublishedNotice && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-emerald-500 text-white px-6 py-2.5 text-xs font-bold text-center flex items-center justify-center gap-2 shadow-inner"
            >
              <Check className="w-4 h-4" />
              <span>Broadcast Successfully Published Live to Listeners! 📻✨</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tab Navigation */}
        <div className="flex border-b border-gray-100 bg-[#FFF8EE] overflow-x-auto p-1.5 gap-1 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'dashboard'
                ? 'bg-[#FF9A9A] text-white shadow-xs font-bold'
                : 'text-[#6D2E46] hover:bg-white/80'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>📊 Dashboard</span>
          </button>

          <button
            onClick={() => setActiveTab('stats')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'stats'
                ? 'bg-[#FF9A9A] text-white shadow-xs font-bold'
                : 'text-[#6D2E46] hover:bg-white/80'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            <span>📈 Stats</span>
          </button>

          <button
            onClick={() => setActiveTab('requests')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors relative ${
              activeTab === 'requests'
                ? 'bg-[#FF9A9A] text-white shadow-xs font-bold'
                : 'text-[#6D2E46] hover:bg-white/80'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>🎵 Requests</span>
            {requestsList.filter((r) => r.status === 'pending').length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-500 text-white animate-pulse">
                {requestsList.filter((r) => r.status === 'pending').length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('recovery')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'recovery'
                ? 'bg-amber-600 text-white shadow-xs font-bold'
                : 'text-amber-800 bg-amber-50/80 hover:bg-amber-100'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRecovering ? 'animate-spin' : ''}`} />
            <span>🛠️ Data Recovery</span>
          </button>

          <button
            onClick={() => setActiveTab('songs')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'songs'
                ? 'bg-[#FF9A9A] text-white shadow-xs font-bold'
                : 'text-[#6D2E46] hover:bg-white/80'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span>🎵 Songs</span>
          </button>

          <button
            onClick={() => setActiveTab('messages')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'messages'
                ? 'bg-[#FF9A9A] text-white shadow-xs font-bold'
                : 'text-[#6D2E46] hover:bg-white/80'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>💌 Messages</span>
          </button>

          <button
            onClick={() => setActiveTab('letter')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'letter'
                ? 'bg-[#FF9A9A] text-white shadow-xs font-bold'
                : 'text-[#6D2E46] hover:bg-white/80'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>💖 Love Letter</span>
          </button>

          <button
            onClick={() => setActiveTab('rj')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'rj'
                ? 'bg-[#FF9A9A] text-white shadow-xs font-bold'
                : 'text-[#6D2E46] hover:bg-white/80'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>🎙 RJ Voice</span>
          </button>

          <button
            onClick={() => setActiveTab('radio')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'radio'
                ? 'bg-[#FF9A9A] text-white shadow-xs font-bold'
                : 'text-[#6D2E46] hover:bg-white/80'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>📻 Radio</span>
          </button>

          <button
            onClick={() => setActiveTab('appearance')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'appearance'
                ? 'bg-[#FF9A9A] text-white shadow-xs font-bold'
                : 'text-[#6D2E46] hover:bg-white/80'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>🎨 Appearance</span>
          </button>

          <button
            onClick={() => setActiveTab('artwork')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'artwork'
                ? 'bg-[#FF9A9A] text-white shadow-xs font-bold'
                : 'text-[#6D2E46] hover:bg-white/80'
            }`}
          >
            <Image className="w-3.5 h-3.5" />
            <span>📸 Artwork</span>
          </button>

          <button
            onClick={() => setActiveTab('security')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'security'
                ? 'bg-[#FF9A9A] text-white shadow-xs font-bold'
                : 'text-[#6D2E46] hover:bg-white/80'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>🔒 Security</span>
          </button>
        </div>

        {/* Modal Body Content Area */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5 text-[#4A3E3D]">
          {/* TAB 0: ADMIN DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-5">
              {/* Broadcast Live Status Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFD6E7] to-[#FFF3B0] border border-[#FF9A9A]/40 flex items-center justify-between shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#FF9A9A] text-white flex items-center justify-center font-bold text-lg shadow-sm">
                    🐸
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#6D2E46] flex items-center gap-2">
                      <span>{draftRadioConfig.stationName || 'Mendhak FM'}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] uppercase font-mono tracking-wider animate-pulse">
                        ● LIVE ON AIR
                      </span>
                    </h3>
                    <p className="text-xs text-[#8B7368]">
                      {draftRadioConfig.subtitle || 'Private Radio Station'} • Cloud Synchronized
                    </p>
                  </div>
                </div>
                <button
                  onClick={handlePublishBroadcast}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF9A9A] to-[#FF8282] text-white font-bold text-xs hover:opacity-95 shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                >
                  <Radio className="w-4 h-4 text-white" />
                  <span>Publish Broadcast</span>
                </button>
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[#FF9A9A]">
                    <Music className="w-5 h-5" />
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-pink-100 text-[#6D2E46] px-1.5 py-0.5 rounded">
                      Songs
                    </span>
                  </div>
                  <div className="mt-2">
                    <p className="text-2xl font-bold font-mono text-[#5A4A42]">
                      {draftStations.reduce((acc, st) => acc + (st.playlist?.length || 0), 0)}
                    </p>
                    <p className="text-[11px] text-[#8B7368] font-medium">Tracks across stations</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[#FF9A9A]">
                    <MessageSquare className="w-5 h-5" />
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-pink-100 text-[#6D2E46] px-1.5 py-0.5 rounded">
                      Messages
                    </span>
                  </div>
                  <div className="mt-2">
                    <p className="text-2xl font-bold font-mono text-[#5A4A42]">{draftMessages.length}</p>
                    <p className="text-[11px] text-[#8B7368] font-medium">Emotional interludes</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[#FF9A9A]">
                    <Radio className="w-5 h-5" />
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-pink-100 text-[#6D2E46] px-1.5 py-0.5 rounded">
                      Stations
                    </span>
                  </div>
                  <div className="mt-2">
                    <p className="text-2xl font-bold font-mono text-[#5A4A42]">{draftStations.length}</p>
                    <p className="text-[11px] text-[#8B7368] font-medium">Frequencies tuned</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[#FF9A9A]">
                    <Mic className="w-5 h-5" />
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-pink-100 text-[#6D2E46] px-1.5 py-0.5 rounded">
                      RJ Clips
                    </span>
                  </div>
                  <div className="mt-2">
                    <p className="text-2xl font-bold font-mono text-[#5A4A42]">
                      {draftRjVoices.betweenSongClips.length + (draftRjVoices.introAudioUrl ? 1 : 0) + (draftRjVoices.endingAudioUrl ? 1 : 0)}
                    </p>
                    <p className="text-[11px] text-[#8B7368] font-medium">Voice announcements</p>
                  </div>
                </div>
              </div>

              {/* Dashboard Quick Actions */}
              <div className="p-4 rounded-2xl bg-white border border-[#FFD6E7] space-y-3">
                <h4 className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#FF9A9A]" />
                  <span>Quick Admin Navigation</span>
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    onClick={() => setActiveTab('songs')}
                    className="p-3 rounded-xl bg-[#FFF8EE] hover:bg-pink-50 border border-[#FFD6E7] text-left cursor-pointer transition-colors"
                  >
                    <p className="text-xs font-bold text-[#6D2E46] flex items-center gap-1">
                      <Music className="w-3.5 h-3.5 text-[#FF9A9A]" />
                      <span>Manage Songs</span>
                    </p>
                    <p className="text-[10px] text-[#8B7368] mt-1">Upload MP3, reorder, delete</p>
                  </button>

                  <button
                    onClick={() => setActiveTab('messages')}
                    className="p-3 rounded-xl bg-[#FFF8EE] hover:bg-pink-50 border border-[#FFD6E7] text-left cursor-pointer transition-colors"
                  >
                    <p className="text-xs font-bold text-[#6D2E46] flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5 text-[#FF9A9A]" />
                      <span>Manage Messages</span>
                    </p>
                    <p className="text-[10px] text-[#8B7368] mt-1">Add or edit interludes</p>
                  </button>

                  <button
                    onClick={() => setActiveTab('radio')}
                    className="p-3 rounded-xl bg-[#FFF8EE] hover:bg-pink-50 border border-[#FFD6E7] text-left cursor-pointer transition-colors"
                  >
                    <p className="text-xs font-bold text-[#6D2E46] flex items-center gap-1">
                      <Radio className="w-3.5 h-3.5 text-[#FF9A9A]" />
                      <span>Radio Settings</span>
                    </p>
                    <p className="text-[10px] text-[#8B7368] mt-1">Name, welcome, ending</p>
                  </button>

                  <button
                    onClick={() => setActiveTab('rj')}
                    className="p-3 rounded-xl bg-[#FFF8EE] hover:bg-pink-50 border border-[#FFD6E7] text-left cursor-pointer transition-colors"
                  >
                    <p className="text-xs font-bold text-[#6D2E46] flex items-center gap-1">
                      <Mic className="w-3.5 h-3.5 text-[#FF9A9A]" />
                      <span>RJ Voices</span>
                    </p>
                    <p className="text-[10px] text-[#8B7368] mt-1">Intro & between clips</p>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB: STATS PAGE WITH PASTEL CARDS */}
          {activeTab === 'stats' && (
            <div className="space-y-5">
              {/* Header Info Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFD6E7] via-[#FFF3B0] to-[#E2F0CB] border border-[#FF9A9A]/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#FF9A9A] text-white flex items-center justify-center font-bold text-xl shadow-xs">
                    📊
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#6D2E46] flex items-center gap-2">
                      <span>Broadcast & Radio Analytics</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-mono uppercase tracking-wider">
                        Live Stats
                      </span>
                    </h3>
                    <p className="text-xs text-[#8B6B69] font-medium">
                      Real-time overview of songs, duration, cloud storage, and listener metrics.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <span className="text-[11px] font-bold text-[#6D2E46] bg-white/80 px-3 py-1.5 rounded-xl border border-pink-200 shadow-2xs">
                    Updated Just Now ✨
                  </span>
                </div>
              </div>

              {/* Pastel Grid of Core Stats Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {/* 1. Total Songs */}
                <motion.div
                  whileHover={{ y: -2 }}
                  className="p-4 rounded-2xl bg-[#FFF0F5] border-2 border-[#FFD6E7] shadow-xs flex flex-col justify-between relative overflow-hidden group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-[#FF9A9A]/20 text-[#6D2E46] flex items-center justify-center">
                      <Music className="w-5 h-5 text-[#FF6B8B]" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#FFD6E7] text-[#6D2E46] text-[10px] font-bold">
                      {draftStations.length} Stations
                    </span>
                  </div>
                  <div>
                    <p className="text-2xl font-black text-[#6D2E46] tracking-tight">{totalSongs}</p>
                    <p className="text-xs font-extrabold text-[#6D2E46] mt-0.5">Total Songs</p>
                    <p className="text-[11px] text-[#8B6B69] font-medium mt-0.5">
                      Playlist tracks across all frequencies
                    </p>
                  </div>
                  <div className="absolute -right-4 -bottom-4 w-16 h-16 bg-[#FF9A9A]/10 rounded-full blur-xs pointer-events-none" />
                </motion.div>

                {/* 2. Total Broadcasts */}
                <motion.div
                  whileHover={{ y: -2 }}
                  className="p-4 rounded-2xl bg-[#F3E8FF] border-2 border-[#E9D5FF] shadow-xs flex flex-col justify-between relative overflow-hidden group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-[#C084FC]/20 text-[#6B21A8] flex items-center justify-center">
                      <Radio className="w-5 h-5 text-[#A855F7]" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#E9D5FF] text-[#6B21A8] text-[10px] font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-ping" />
                      Live Sync
                    </span>
                  </div>
                  <div>
                    <p className="text-2xl font-black text-[#581C87] tracking-tight">{broadcastCount}</p>
                    <p className="text-xs font-extrabold text-[#581C87] mt-0.5">Total Broadcasts</p>
                    <p className="text-[11px] text-[#7E22CE]/80 font-medium mt-0.5">
                      Published updates & live broadcasts
                    </p>
                  </div>
                  <div className="absolute -right-4 -bottom-4 w-16 h-16 bg-[#C084FC]/10 rounded-full blur-xs pointer-events-none" />
                </motion.div>

                {/* 3. Last Published Date */}
                <motion.div
                  whileHover={{ y: -2 }}
                  className="p-4 rounded-2xl bg-[#ECFDF5] border-2 border-[#A7F3D0] shadow-xs flex flex-col justify-between relative overflow-hidden group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-[#34D399]/20 text-[#065F46] flex items-center justify-center">
                      <Calendar className="w-5 h-5 text-[#059669]" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#A7F3D0] text-[#065F46] text-[10px] font-bold">
                      Firestore
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-black text-[#065F46] tracking-tight line-clamp-1">{lastPublishedDate}</p>
                    <p className="text-xs font-extrabold text-[#065F46] mt-0.5">Last Published Date</p>
                    <p className="text-[11px] text-[#047857]/80 font-medium mt-0.5">
                      Most recent cloud station publish
                    </p>
                  </div>
                  <div className="absolute -right-4 -bottom-4 w-16 h-16 bg-[#34D399]/10 rounded-full blur-xs pointer-events-none" />
                </motion.div>

                {/* 4. Total Listening Time */}
                <motion.div
                  whileHover={{ y: -2 }}
                  className="p-4 rounded-2xl bg-[#FEF3C7] border-2 border-[#FDE68A] shadow-xs flex flex-col justify-between relative overflow-hidden group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/20 text-[#92400E] flex items-center justify-center">
                      <Headphones className="w-5 h-5 text-[#D97706]" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#FDE68A] text-[#92400E] text-[10px] font-bold">
                      Active Session
                    </span>
                  </div>
                  <div>
                    <p className="text-2xl font-black text-[#78350F] tracking-tight">{formatDurationFormatted(totalListeningSeconds)}</p>
                    <p className="text-xs font-extrabold text-[#78350F] mt-0.5">Total Listening Time</p>
                    <p className="text-[11px] text-[#92400E]/80 font-medium mt-0.5">
                      Accumulated listener stream time
                    </p>
                  </div>
                  <div className="absolute -right-4 -bottom-4 w-16 h-16 bg-[#F59E0B]/10 rounded-full blur-xs pointer-events-none" />
                </motion.div>

                {/* 5. Playlist Duration */}
                <motion.div
                  whileHover={{ y: -2 }}
                  className="p-4 rounded-2xl bg-[#E0F2FE] border-2 border-[#BAE6FD] shadow-xs flex flex-col justify-between relative overflow-hidden group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-[#38BDF8]/20 text-[#075985] flex items-center justify-center">
                      <ListMusic className="w-5 h-5 text-[#0284C7]" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#BAE6FD] text-[#075985] text-[10px] font-bold">
                      Continuous
                    </span>
                  </div>
                  <div>
                    <p className="text-2xl font-black text-[#0C4A6E] tracking-tight">{formatDurationFormatted(playlistDurationSeconds)}</p>
                    <p className="text-xs font-extrabold text-[#0C4A6E] mt-0.5">Playlist Duration</p>
                    <p className="text-[11px] text-[#0369A1]/80 font-medium mt-0.5">
                      Combined runtime of all station tracks
                    </p>
                  </div>
                  <div className="absolute -right-4 -bottom-4 w-16 h-16 bg-[#38BDF8]/10 rounded-full blur-xs pointer-events-none" />
                </motion.div>

                {/* 6. Storage Used */}
                <motion.div
                  whileHover={{ y: -2 }}
                  className="p-4 rounded-2xl bg-[#FFE4E6] border-2 border-[#FECDD3] shadow-xs flex flex-col justify-between relative overflow-hidden group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-[#FB7185]/20 text-[#9F1239] flex items-center justify-center">
                      <HardDrive className="w-5 h-5 text-[#E11D48]" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#FECDD3] text-[#9F1239] text-[10px] font-bold">
                      IndexedDB + Cloud
                    </span>
                  </div>
                  <div>
                    <p className="text-2xl font-black text-[#881337] tracking-tight">{calculateStorageUsedMB()}</p>
                    <p className="text-xs font-extrabold text-[#881337] mt-0.5">Storage Used</p>
                    <p className="text-[11px] text-[#BE123C]/80 font-medium mt-0.5">
                      Audio files, RJ clips & asset cache
                    </p>
                  </div>
                  <div className="absolute -right-4 -bottom-4 w-16 h-16 bg-[#FB7185]/10 rounded-full blur-xs pointer-events-none" />
                </motion.div>
              </div>

              {/* 7. Latest Uploaded Song Banner Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFF3B0] via-[#FFD6E7] to-[#FFF3B0] border-2 border-white shadow-xs relative overflow-hidden">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-white/90 text-[#6D2E46] flex items-center justify-center text-xl shadow-xs shrink-0 font-bold overflow-hidden">
                      {latestSong?.coverArtUrl ? (
                        <img src={latestSong.coverArtUrl} alt="Cover" className="w-full h-full object-cover rounded-2xl" />
                      ) : (
                        '🎵'
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-[#FF9A9A] text-white text-[9px] font-bold uppercase tracking-wider">
                          Latest Uploaded Song
                        </span>
                        {latestSong?.stationName && (
                          <span className="text-[10px] font-bold text-[#8B6B69]">
                            • Station: {latestSong.stationName}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-black text-[#6D2E46] mt-0.5">
                        {latestSong ? latestSong.title : 'No songs uploaded yet'}
                      </h4>
                      <p className="text-xs text-[#8B6B69] font-medium">
                        {latestSong ? `Artist: ${latestSong.artist}` : 'Upload your first MP3 in the Songs tab'}
                      </p>
                    </div>
                  </div>

                  {latestSong && (
                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <div className="px-3 py-1.5 rounded-xl bg-white/90 text-[#6D2E46] text-xs font-bold shadow-2xs flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#FF9A9A]" />
                        <span>{latestSong.duration}</span>
                      </div>
                      <div className="px-3 py-1.5 rounded-xl bg-white/90 text-[#6D2E46] text-xs font-bold shadow-2xs flex items-center gap-1.5">
                        <HardDrive className="w-3.5 h-3.5 text-[#FF9A9A]" />
                        <span>{latestSong.fileSize}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Station Breakdown Summary */}
              <div className="p-4 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] space-y-3">
                <h4 className="text-xs font-bold text-[#6D2E46] flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-[#FF9A9A]" />
                    <span>Station Distribution Summary</span>
                  </span>
                  <span className="text-[10px] text-[#8B6B69] font-medium">
                    {draftStations.length} Radio Frequencies
                  </span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {draftStations.map((station) => (
                    <div
                      key={station.id}
                      className="p-3 rounded-xl bg-white border border-[#FFD6E7] flex items-center justify-between shadow-2xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-[#FFD6E7]/50 text-[#6D2E46] font-bold text-xs flex items-center justify-center">
                          {station.frequency}
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-[#6D2E46]">{station.name}</p>
                          <p className="text-[10px] text-[#8B6B69]">{station.hostName}</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-pink-50 text-[#FF9A9A] text-xs font-extrabold">
                        {station.playlist.length} songs
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: LISTENER SONG REQUESTS */}
          {activeTab === 'requests' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFF0F5] to-[#FFF8EE] border border-[#FFD6E7] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div>
                  <h3 className="text-sm font-bold text-[#6D2E46] flex items-center gap-2">
                    <ListMusic className="w-4 h-4 text-[#FF9A9A]" />
                    <span>Listener Song Requests 🎵</span>
                  </h3>
                  <p className="text-xs text-[#8B7368] mt-0.5">
                    Review and manage song requests submitted live by listeners via RadioPlayer.
                  </p>
                </div>

                {/* Filter buttons */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {(['all', 'pending', 'approved', 'played', 'rejected'] as const).map((status) => {
                    const count = status === 'all'
                      ? requestsList.length
                      : requestsList.filter((r) => r.status === status).length;
                    return (
                      <button
                        key={status}
                        onClick={() => setRequestFilter(status)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-bold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                          requestFilter === status
                            ? 'bg-[#FF9A9A] text-white shadow-2xs'
                            : 'bg-white/80 text-[#6D2E46] hover:bg-white border border-[#FFD6E7]'
                        }`}
                      >
                        {status} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Requests List */}
              <div className="space-y-2.5">
                {requestsList.filter((r) => requestFilter === 'all' || r.status === requestFilter).length === 0 ? (
                  <div className="p-8 text-center bg-white/70 rounded-2xl border border-dashed border-[#FFD6E7] space-y-2">
                    <Music className="w-8 h-8 text-[#FF9A9A]/60 mx-auto" />
                    <p className="text-xs font-bold text-[#6D2E46]">No {requestFilter !== 'all' ? requestFilter : ''} requests found</p>
                    <p className="text-[11px] text-[#8B7368]">
                      When listeners submit a song request on Mendhak FM, it will appear here in real time!
                    </p>
                  </div>
                ) : (
                  requestsList
                    .filter((r) => requestFilter === 'all' || r.status === requestFilter)
                    .map((req) => (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-2xl bg-white border border-[#FFD6E7] shadow-2xs space-y-2 hover:border-[#FF9A9A] transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-[#6D2E46]">{req.title}</span>
                              <span className="text-xs text-[#8B7368] font-semibold">by {req.artist}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8B7368] mt-0.5">
                              {req.listenerName && (
                                <span className="font-bold text-[#6D2E46]">
                                  From: {req.listenerName}
                                </span>
                              )}
                              {req.createdAt && (
                                <span className="opacity-75">
                                  • {new Date(req.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Status Badge */}
                          <div className="self-start sm:self-auto">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold capitalize ${
                                req.status === 'pending'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-200 animate-pulse'
                                  : req.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : req.status === 'played'
                                  ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                  : 'bg-rose-100 text-rose-800 border border-rose-200'
                              }`}
                            >
                              {req.status}
                            </span>
                          </div>
                        </div>

                        {req.dedication && (
                          <div className="p-2.5 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs text-[#5A4A42] italic font-serif-love">
                            "{req.dedication}"
                          </div>
                        )}

                        {/* Action buttons */}
                        <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100">
                          <div className="flex items-center gap-1.5">
                            {req.status !== 'approved' && (
                              <button
                                onClick={async () => {
                                  if (req.id) await updateSongRequestStatus(req.id, 'approved');
                                }}
                                className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold cursor-pointer transition-colors"
                              >
                                ✓ Approve
                              </button>
                            )}
                            {req.status !== 'played' && (
                              <button
                                onClick={async () => {
                                  if (req.id) await updateSongRequestStatus(req.id, 'played');
                                }}
                                className="px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold cursor-pointer transition-colors"
                              >
                                📻 Mark Played
                              </button>
                            )}
                            {req.status !== 'rejected' && (
                              <button
                                onClick={async () => {
                                  if (req.id) await updateSongRequestStatus(req.id, 'rejected');
                                }}
                                className="px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer transition-colors"
                              >
                                ✕ Reject
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                setNewSongTitle(req.title);
                                setNewSongArtist(req.artist);
                                setActiveTab('songs');
                              }}
                              className="px-2.5 py-1 rounded-xl bg-[#FFD6E7] hover:bg-[#FFBBD5] text-[#6D2E46] text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1"
                              title="Add this song to active station playlist"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add to Playlist</span>
                            </button>

                            <button
                              onClick={async () => {
                                if (req.id && confirm('Delete this song request?')) {
                                  await deleteSongRequest(req.id);
                                }
                              }}
                              className="p-1.5 rounded-xl hover:bg-rose-50 text-rose-600 cursor-pointer transition-colors"
                              title="Delete request"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          )}

          {/* TAB: DATA RECOVERY */}
          {activeTab === 'recovery' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/5 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div>
                  <h3 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                    <RefreshCw className={`w-4 h-4 text-amber-600 ${isRecovering ? 'animate-spin' : ''}`} />
                    <span>Critical Data Recovery & Asset Relinker 🛠️</span>
                  </h3>
                  <p className="text-xs text-amber-800 mt-1 max-w-xl">
                    Searches IndexedDB persistent audio storage, LocalStorage snapshots, and Firestore databases for original audio URLs and cover images of previously uploaded songs, automatically relinking them without overwriting the database.
                  </p>
                </div>

                <button
                  onClick={handleRunRecovery}
                  disabled={isRecovering}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-98 disabled:opacity-50 whitespace-nowrap self-start sm:self-auto"
                >
                  <RefreshCw className={`w-4 h-4 ${isRecovering ? 'animate-spin' : ''}`} />
                  <span>{isRecovering ? 'Scanning & Relinking...' : 'Run Data Recovery Scan 🔍'}</span>
                </button>
              </div>

              {recoveryReport ? (
                <div className="space-y-4 animate-fade-in">
                  {/* Summary Bar */}
                  <div className="p-3.5 rounded-2xl bg-white border border-amber-200 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-amber-600" />
                        <span>Recovery Audit Report ({recoveryReport.timestamp})</span>
                      </span>
                      <span className="text-[10px] text-gray-500 font-mono">
                        {recoveryReport.totalSongsChecked} total songs audited
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center pt-1">
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                        <span className="block text-lg font-black text-emerald-700">
                          {recoveryReport.relinkedSongs.length}
                        </span>
                        <span className="text-[10px] font-bold text-emerald-800">Songs Relinked</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                        <span className="block text-lg font-black text-amber-700">
                          {recoveryReport.missingSongs.length}
                        </span>
                        <span className="text-[10px] font-bold text-amber-800">Files Missing</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200">
                        <span className="block text-lg font-black text-blue-700">
                          {recoveryReport.intactSongsCount}
                        </span>
                        <span className="text-[10px] font-bold text-blue-800">Intact / Healthy</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200">
                        <span className="block text-lg font-black text-purple-700">
                          {recoveryReport.totalSongsChecked}
                        </span>
                        <span className="text-[10px] font-bold text-purple-800">Total Checked</span>
                      </div>
                    </div>

                    <p className="text-xs font-semibold text-gray-700 bg-amber-50/60 p-2 rounded-xl text-center border border-amber-100">
                      {recoveryReport.statusMessage}
                    </p>
                  </div>

                  {/* Section 1: Successfully Relinked Songs */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Songs Successfully Relinked ({recoveryReport.relinkedSongs.length})</span>
                    </h4>

                    {recoveryReport.relinkedSongs.length === 0 ? (
                      <div className="p-4 text-center bg-white/60 rounded-xl border border-dashed border-gray-200 text-xs text-gray-500">
                        No damaged links found requiring relinking.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {recoveryReport.relinkedSongs.map((song, i) => (
                          <div
                            key={`relinked-${i}`}
                            className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-emerald-950">{song.title}</span>
                                <span className="text-xs text-emerald-800">by {song.artist}</span>
                              </div>
                              <span className="text-[10px] text-emerald-700 font-medium">
                                Playlist Station: {song.stationName}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {song.recoveredAudio && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                  ✓ Audio Relinked ({song.audioSource || 'Storage'})
                                </span>
                              )}
                              {song.recoveredCover && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-300">
                                  ✓ Cover Relinked ({song.coverSource || 'Backup'})
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Section 2: Songs Whose Files No Longer Exist in Storage */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span>Songs Whose Files No Longer Exist in Storage ({recoveryReport.missingSongs.length})</span>
                    </h4>

                    {recoveryReport.missingSongs.length === 0 ? (
                      <div className="p-4 text-center bg-emerald-50/50 rounded-xl border border-emerald-200 text-xs font-bold text-emerald-800">
                        ✓ Excellent! All songs in your broadcast have active audio files in storage!
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {recoveryReport.missingSongs.map((song, i) => (
                          <div
                            key={`missing-${i}`}
                            className="p-3 rounded-xl bg-amber-50/80 border border-amber-300 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-amber-950">{song.title}</span>
                                <span className="text-xs text-amber-800">by {song.artist}</span>
                              </div>
                              <span className="text-[10px] text-amber-700 font-medium">
                                Station: {song.stationName}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <div className="flex flex-wrap items-center gap-1">
                                {song.missingAssets.map((asset, aIdx) => (
                                  <span
                                    key={aIdx}
                                    className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300"
                                  >
                                    ⚠️ {asset}
                                  </span>
                                ))}
                              </div>

                              <button
                                onClick={() => {
                                  setNewSongTitle(song.title);
                                  setNewSongArtist(song.artist);
                                  setActiveTab('songs');
                                }}
                                className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold cursor-pointer whitespace-nowrap"
                                title="Go to Songs tab to re-upload MP3"
                              >
                                Re-upload
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center bg-white/80 rounded-2xl border border-dashed border-amber-300 space-y-3">
                  <Search className="w-8 h-8 text-amber-500 mx-auto" />
                  <div>
                    <h4 className="text-xs font-bold text-amber-950">No Recovery Scan Run Yet</h4>
                    <p className="text-[11px] text-amber-800 mt-0.5 max-w-md mx-auto">
                      Click the button above to perform a complete diagnostic scan across IndexedDB, LocalStorage, and Firestore to automatically relink lost song files.
                    </p>
                  </div>
                  <button
                    onClick={handleRunRecovery}
                    disabled={isRecovering}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRecovering ? 'animate-spin' : ''}`} />
                    <span>Run Data Recovery Scan Now</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 1: SONGS MANAGEMENT & PLAYLIST BUILDER */}
          {activeTab === 'songs' && (
            <div className="space-y-5">
              {/* Playlist Builder Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFF8EE] to-[#FFF0F5] border border-[#FFD6E7] space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
                    <Music className="w-4 h-4 text-[#FF9A9A]" />
                    <span>📻 Playlist Builder (Active Broadcast Playlists)</span>
                  </h4>
                  <span className="text-[10px] font-bold text-[#8B7368]">
                    {draftStations.length} Playlists Configured
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {draftStations.map((st, i) => (
                    <div
                      key={st.id}
                      className={`p-2.5 rounded-xl border text-xs flex flex-col justify-between transition-all cursor-pointer ${
                        i === selectedStationIndex
                          ? 'bg-white border-[#FF9A9A] shadow-xs font-bold'
                          : 'bg-white/60 border-gray-200 hover:bg-white'
                      }`}
                      onClick={() => setSelectedStationIndex(i)}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-xs font-bold text-[#6D2E46]">{st.name}</p>
                          <p className="text-[10px] text-[#8B7368] font-mono">{st.frequency} MHz • {st.playlist.length} songs</p>
                        </div>
                        {i === selectedStationIndex && (
                          <span className="w-2 h-2 rounded-full bg-[#FF9A9A] animate-ping" />
                        )}
                      </div>

                      <div className="flex items-center gap-1 mt-2 pt-2 border-t border-pink-100 justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicatePlaylist(i);
                          }}
                          className="px-2 py-0.5 rounded bg-pink-100 hover:bg-pink-200 text-[#6D2E46] text-[10px] font-bold cursor-pointer"
                          title="Duplicate Playlist"
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeletePlaylist(i);
                          }}
                          className="px-2 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-700 text-[10px] font-bold cursor-pointer"
                          title="Delete Playlist"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Create New Playlist Form */}
                <form onSubmit={handleCreatePlaylist} className="flex gap-2 pt-2 border-t border-pink-100">
                  <input
                    type="text"
                    placeholder="New Playlist Name (e.g. Rainy Midnight Chill)"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                    required
                  />
                  <input
                    type="text"
                    placeholder="MHz (e.g. 101.5)"
                    value={newPlaylistFreq}
                    onChange={(e) => setNewPlaylistFreq(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-xl bg-white border border-[#FFD6E7] text-xs font-mono focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white font-bold text-xs cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Playlist</span>
                  </button>
                </form>
              </div>

              {/* Station Selection & Search */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#FFF8EE] p-3 rounded-2xl border border-[#FFD6E7]">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#8B7368]">Editing Playlist:</span>
                  <select
                    value={selectedStationIndex}
                    onChange={(e) => setSelectedStationIndex(parseInt(e.target.value))}
                    className="px-3 py-1.5 rounded-xl bg-white border border-[#FFD6E7] text-xs font-bold text-[#6D2E46] focus:outline-none"
                  >
                    {draftStations.map((st, i) => (
                      <option key={st.id} value={i}>
                        {st.frequency} MHz - {st.name} ({st.playlist.length} Tracks)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Search Box */}
                <input
                  type="text"
                  placeholder="🔍 Search songs in playlist..."
                  value={songSearchQuery}
                  onChange={(e) => setSongSearchQuery(e.target.value)}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none w-full sm:w-56"
                />
              </div>

              {/* Upload New Song Form */}
              <div className="p-4 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] space-y-3">
                <h4 className="text-xs font-bold text-[#6D2E46] flex items-center justify-between gap-1.5 flex-wrap">
                  <span className="flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-[#FF9A9A]" />
                    <span>Upload & Add New Song to {draftStations[selectedStationIndex]?.name || 'Station'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      window.location.hash = '#upload';
                    }}
                    className="px-2.5 py-1 rounded-xl bg-pink-100 hover:bg-pink-200 text-[#6D2E46] text-[11px] font-bold flex items-center gap-1 shadow-2xs cursor-pointer"
                  >
                    <span>📱 Mobile Upload Link (#upload)</span>
                  </button>
                </h4>

                <form onSubmit={handleAddSong} className="space-y-3">
                  {/* File Upload Button & Progress Section */}
                  <div className="space-y-2 p-3 bg-white rounded-xl border border-[#FFD6E7]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="px-4 py-2 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs transition-transform active:scale-95">
                        <Upload className="w-4 h-4 text-white" />
                        <span>Select Audio File(s) to Upload (Bulk Supported)</span>
                        <input
                          type="file"
                          accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
                          multiple
                          onChange={handleSongFileSelect}
                          className="hidden"
                          disabled={isUploadingSong}
                        />
                      </label>

                      {newSongAudioUrl && (
                        <button
                          type="button"
                          onClick={() => handleTogglePreview(newSongAudioUrl)}
                          className="px-3 py-1.5 rounded-xl bg-[#FFD6E7] text-[#6D2E46] text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-pink-200"
                        >
                          {isPlayingPreview ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          <span>Preview Audio</span>
                        </button>
                      )}
                    </div>

                    {/* Progress Bar */}
                    {isUploadingSong && (
                      <div className="space-y-1">
                        <div className="w-full h-2 bg-pink-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#FF9A9A] transition-all duration-300"
                            style={{ width: `${uploadProgress || 10}%` }}
                          />
                        </div>
                        <p className="text-[10px] text-[#8B7368] font-mono animate-pulse">
                          Uploading... {uploadProgress || 10}%
                        </p>
                      </div>
                    )}

                    {/* Status Message / Confirmation */}
                    {uploadStatusMessage && (
                      <div className="p-2 rounded-lg bg-[#D8F3DC]/60 border border-[#B7E4C7] text-[11px] font-bold text-[#2D6A4F] flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-[#2D6A4F]" />
                        <span>{uploadStatusMessage}</span>
                      </div>
                    )}
                  </div>

                  {/* Album Cover Artwork Upload Section */}
                  <div className="p-3 bg-[#FFF8EE] rounded-2xl border border-[#FFD6E7] space-y-2">
                    <label className="text-[11px] font-bold text-[#6D2E46] flex items-center gap-1.5">
                      <Image className="w-3.5 h-3.5 text-[#FF9A9A]" />
                      <span>Album Cover Artwork (Optional)</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-14 rounded-xl overflow-hidden border-2 border-[#FFD6E7] shrink-0 bg-white shadow-xs">
                        {newSongCoverArtUrl ? (
                          <img src={newSongCoverArtUrl} alt="Album Cover Preview" className="w-full h-full object-cover" />
                        ) : (
                          <MendhakFMIllustration className="w-full h-full" size="sm" />
                        )}
                      </div>
                      <div className="flex flex-col gap-1.5 flex-1">
                        <div className="flex items-center gap-2">
                          <label className="px-3 py-1.5 rounded-xl bg-pink-50 hover:bg-pink-100 border border-[#FFD6E7] text-xs font-bold text-[#6D2E46] flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs">
                            <Upload className="w-3.5 h-3.5 text-[#FF9A9A]" />
                            <span>{newSongCoverArtUrl ? 'Change Cover' : 'Upload Cover Image'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) =>
                                handleFileUpload(e, 'artwork', (url) => setNewSongCoverArtUrl(url))
                              }
                              className="hidden"
                            />
                          </label>
                          {newSongCoverArtUrl && (
                            <button
                              type="button"
                              onClick={() => setNewSongCoverArtUrl(null)}
                              className="px-2.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs text-gray-600 font-bold cursor-pointer"
                            >
                              Remove Artwork
                            </button>
                          )}
                        </div>
                        <p className="text-[10px] text-[#8B7368]">
                          {newSongCoverArtUrl
                            ? 'Custom album cover uploaded'
                            : 'If no cover is uploaded, default Mendhak FM illustration will be displayed in player.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-[#8B7368] mb-0.5 block">Song Title</label>
                      <input
                        type="text"
                        placeholder="Song Title (e.g. Mendhak Love Waltz)"
                        value={newSongTitle}
                        onChange={(e) => setNewSongTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-[#8B7368] mb-0.5 block">Artist Name</label>
                      <input
                        type="text"
                        placeholder="Artist Name (e.g. Chicku Acoustic)"
                        value={newSongArtist}
                        onChange={(e) => setNewSongArtist(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-[#8B7368] mb-0.5 block">Duration</label>
                      <input
                        type="text"
                        placeholder="Duration (e.g. 3:45)"
                        value={newSongDuration}
                        onChange={(e) => setNewSongDuration(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-[#8B7368] mb-0.5 block">File Size</label>
                      <input
                        type="text"
                        placeholder="File Size (e.g. 4.12 MB)"
                        value={newSongFileSize || ''}
                        onChange={(e) => setNewSongFileSize(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                        readOnly
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-[#8B7368] mb-0.5 block">Mood / Theme</label>
                      <input
                        type="text"
                        placeholder="Mood (e.g. Cozy & Romantic)"
                        value={newSongMood}
                        onChange={(e) => setNewSongMood(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isUploadingSong}
                    className="w-full py-2.5 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider shadow-xs cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add to Playlist</span>
                  </button>
                </form>
              </div>

              {/* Existing Playlist Items */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#6D2E46]">
                  Playlist for {draftStations[selectedStationIndex]?.name} ({draftStations[selectedStationIndex]?.playlist.length || 0} Songs)
                </h4>

                {draftStations[selectedStationIndex]?.playlist.map((track, trackIdx) => (
                  <div
                    key={track.id}
                    className="p-3 rounded-2xl bg-white border border-[#FFD6E7] shadow-2xs space-y-2"
                  >
                    {editingTrackId === track.id ? (
                      <div className="space-y-2 p-2.5 bg-[#FFF8EE] rounded-xl border border-[#FFD6E7]">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#FFD6E7] shrink-0 bg-white">
                            {editSongCoverArtUrl ? (
                              <img src={editSongCoverArtUrl} alt="Cover" className="w-full h-full object-cover" />
                            ) : (
                              <MendhakFMIllustration className="w-full h-full" size="sm" />
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="px-2.5 py-1.5 rounded-lg bg-pink-50 hover:bg-pink-100 border border-[#FFD6E7] text-[11px] font-bold text-[#6D2E46] flex items-center gap-1 cursor-pointer">
                              <Upload className="w-3 h-3 text-[#FF9A9A]" />
                              <span>{editSongCoverArtUrl ? 'Change Cover' : 'Upload Cover'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) =>
                                  handleFileUpload(e, 'artwork', (url) => setEditSongCoverArtUrl(url))
                                }
                                className="hidden"
                              />
                            </label>
                            {editSongCoverArtUrl && (
                              <button
                                type="button"
                                onClick={() => setEditSongCoverArtUrl(null)}
                                className="px-2 py-1 rounded-lg bg-gray-100 text-[10px] font-bold text-gray-600"
                              >
                                Clear Cover
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={editSongTitle}
                            onChange={(e) => setEditSongTitle(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#FFD6E7] text-xs"
                            placeholder="Title"
                          />
                          <input
                            type="text"
                            value={editSongArtist}
                            onChange={(e) => setEditSongArtist(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#FFD6E7] text-xs"
                            placeholder="Artist"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={editSongDuration}
                            onChange={(e) => setEditSongDuration(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#FFD6E7] text-xs"
                            placeholder="Duration"
                          />
                          <input
                            type="text"
                            value={editSongMood}
                            onChange={(e) => setEditSongMood(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#FFD6E7] text-xs"
                            placeholder="Mood"
                          />
                        </div>
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => setEditingTrackId(null)}
                            className="px-3 py-1 text-xs text-gray-500 hover:underline"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleSaveEditSong(selectedStationIndex, trackIdx)}
                            className="px-3 py-1 bg-[#FF9A9A] text-white text-xs font-bold rounded-lg cursor-pointer"
                          >
                            Save Track
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          {/* Track Album Artwork Thumbnail */}
                          <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#FFD6E7] shrink-0 bg-white shadow-2xs">
                            {track.coverArtUrl ? (
                              <img src={track.coverArtUrl} alt={track.title} className="w-full h-full object-cover" />
                            ) : (
                              <MendhakFMIllustration className="w-full h-full" size="sm" />
                            )}
                          </div>

                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-xs font-bold text-[#4A3E3D]">{track.title}</p>
                              {track.audioUrl && (
                                <span className="text-[9px] font-extrabold text-[#2D6A4F] bg-[#D8F3DC] px-2 py-0.5 rounded-full">
                                  ✓ Uploaded MP3
                                </span>
                              )}
                              {track.coverArtUrl && (
                                <span className="text-[9px] font-extrabold text-[#6D2E46] bg-[#FFD6E7] px-2 py-0.5 rounded-full">
                                  🖼️ Artwork
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-[#8B7368]">
                              {track.artist} • {track.duration} {track.fileSize ? `• ${track.fileSize}` : ''} • {track.mood}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {track.audioUrl && (
                            <button
                              onClick={() => handleTogglePreview(track.audioUrl!)}
                              className="p-1.5 rounded-lg bg-pink-100 text-[#6D2E46] hover:bg-pink-200 cursor-pointer"
                              title="Preview Audio"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            onClick={() => handleStartEditSong(track)}
                            className="p-1.5 rounded-lg bg-amber-100 text-amber-700 hover:bg-amber-200 cursor-pointer"
                            title="Edit Song Details"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleMoveSong(selectedStationIndex, trackIdx, 'up')}
                            disabled={trackIdx === 0}
                            className="p-1.5 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-30 cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleMoveSong(selectedStationIndex, trackIdx, 'down')}
                            disabled={trackIdx === draftStations[selectedStationIndex].playlist.length - 1}
                            className="p-1.5 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-30 cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleDeleteSong(selectedStationIndex, trackIdx)}
                            className="p-1.5 rounded-lg bg-rose-100 text-rose-600 hover:bg-rose-200 cursor-pointer"
                            title="Delete Song"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: EMOTIONAL MESSAGES MANAGEMENT */}
          {activeTab === 'messages' && (
            <div className="space-y-5">
              {/* Form to Add New Message */}
              <div className="p-4 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] space-y-3">
                <h4 className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#FF9A9A]" />
                  <span>Add New Between-Song Emotional Message</span>
                </h4>

                <form onSubmit={handleAddMessage} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Message Title (e.g. Broadcast Interlude 🌸)"
                      value={newMessageTitle}
                      onChange={(e) => setNewMessageTitle(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                      required
                    />
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-[#8B7368] whitespace-nowrap">
                        Show after song #:
                      </span>
                      <input
                        type="number"
                        min="0"
                        max="20"
                        value={newMessageTriggerIndex}
                        onChange={(e) => setNewMessageTriggerIndex(parseInt(e.target.value) || 0)}
                        className="w-16 px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                      />
                    </div>
                  </div>

                  <textarea
                    placeholder="Emotional Quote / Note (e.g. In every pause between notes, I am sending you a warm hug...)"
                    value={newMessageQuote}
                    onChange={(e) => setNewMessageQuote(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                    required
                  />

                  <input
                    type="text"
                    placeholder="Subtext / Status (e.g. Song transitioning with love...)"
                    value={newMessageSubtext}
                    onChange={(e) => setNewMessageSubtext(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                  />

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white font-bold text-xs uppercase tracking-wider shadow-xs cursor-pointer"
                  >
                    Save Emotional Message
                  </button>
                </form>
              </div>

              {/* List of Emotional Messages */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#6D2E46]">
                  Configured Emotional Messages ({draftMessages.length})
                </h4>

                {draftMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="p-3.5 rounded-2xl bg-white border border-[#FFD6E7] shadow-2xs space-y-1.5"
                  >
                    {editingMessageId === msg.id ? (
                      <div className="space-y-2 bg-[#FFF8EE] p-3 rounded-xl border border-[#FFD6E7]">
                        <input
                          type="text"
                          value={editMessageTitle}
                          onChange={(e) => setEditMessageTitle(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#FFD6E7] text-xs"
                          placeholder="Title"
                        />
                        <textarea
                          value={editMessageQuote}
                          onChange={(e) => setEditMessageQuote(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#FFD6E7] text-xs"
                          rows={2}
                          placeholder="Quote"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={editMessageSubtext}
                            onChange={(e) => setEditMessageSubtext(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#FFD6E7] text-xs"
                            placeholder="Subtext"
                          />
                          <input
                            type="number"
                            value={editMessageTriggerIndex}
                            onChange={(e) => setEditMessageTriggerIndex(parseInt(e.target.value) || 0)}
                            className="w-16 px-2.5 py-1.5 rounded-lg bg-white border border-[#FFD6E7] text-xs"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setEditingMessageId(null)}
                            className="px-3 py-1 text-xs text-gray-500 hover:underline"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleSaveEditMessage(msg.id)}
                            className="px-3 py-1 bg-[#FF9A9A] text-white text-xs font-bold rounded-lg"
                          >
                            Save Message
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-[#FF9A9A]" />
                            <span>{msg.title}</span>
                          </span>

                          <div className="flex items-center gap-2">
                            <span className="text-[10px] bg-[#FFD6E7] text-[#6D2E46] font-bold px-2 py-0.5 rounded-full">
                              After Song #{msg.triggerAfterSongIndex}
                            </span>
                            <button
                              onClick={() => handleStartEditMessage(msg)}
                              className="p-1 rounded-lg bg-amber-100 text-amber-700 hover:bg-amber-200 cursor-pointer"
                              title="Edit Message"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteMessage(msg.id)}
                              className="p-1 rounded-lg bg-rose-100 text-rose-600 hover:bg-rose-200 cursor-pointer"
                              title="Delete Message"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-[#5C4341] italic font-serif-love">
                          "{msg.quote}"
                        </p>
                        <p className="text-[10px] text-[#8B7368] font-semibold">{msg.subtext}</p>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: RJ VOICE MANAGEMENT */}
          {activeTab === 'rj' && (
            <div className="space-y-5">
              {/* Intro Voice */}
              <div className="p-4 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] space-y-3">
                <h4 className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
                  <Mic className="w-4 h-4 text-[#FF9A9A]" />
                  <span>RJ Intro Voice Message</span>
                </h4>

                <textarea
                  value={draftRjVoices.introTranscript || ''}
                  onChange={(e) =>
                    setDraftRjVoices({ ...draftRjVoices, introTranscript: e.target.value })
                  }
                  placeholder="Intro transcript spoken when radio opens..."
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                />

                <div className="flex items-center gap-3">
                  <label className="px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs font-bold text-[#6D2E46] flex items-center gap-2 cursor-pointer hover:bg-pink-50">
                    <Upload className="w-4 h-4 text-[#FF9A9A]" />
                    <span>
                      {draftRjVoices.introAudioUrl ? '✓ Custom Intro Voice Loaded' : 'Upload Intro Audio'}
                    </span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={(e) =>
                        handleFileUpload(e, 'intro', (url) =>
                          setDraftRjVoices({ ...draftRjVoices, introAudioUrl: url })
                        )
                      }
                      className="hidden"
                    />
                  </label>

                  {draftRjVoices.introAudioUrl && (
                    <button
                      type="button"
                      onClick={() => handleTogglePreview(draftRjVoices.introAudioUrl!)}
                      className="p-2 rounded-xl bg-[#FFD6E7] text-[#6D2E46] text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {isPlayingPreview ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>Preview</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Between Song Voice Messages */}
              <div className="p-4 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] space-y-3">
                <h4 className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#FF9A9A]" />
                  <span>Upload Between-Song RJ Voice Message</span>
                </h4>

                <form onSubmit={handleAddRJClip} className="space-y-3">
                  <input
                    type="text"
                    placeholder="Clip Title (e.g. Late Night Check-in)"
                    value={newRJTitle}
                    onChange={(e) => setNewRJTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                    required
                  />

                  <textarea
                    placeholder="RJ Voice Transcript (e.g. Hello Mendhak... welcome back to your private broadcast...)"
                    value={newRJTranscript}
                    onChange={(e) => setNewRJTranscript(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                    required
                  />

                  <div className="flex items-center gap-3">
                    <label className="px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs font-bold text-[#6D2E46] flex items-center gap-2 cursor-pointer hover:bg-pink-50">
                      <Upload className="w-4 h-4 text-[#FF9A9A]" />
                      <span>{newRJAudioUrl ? '✓ Audio Loaded' : 'Upload Audio File'}</span>
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={(e) =>
                          handleFileUpload(e, 'messages', (url) => setNewRJAudioUrl(url))
                        }
                        className="hidden"
                      />
                    </label>

                    {newRJAudioUrl && (
                      <button
                        type="button"
                        onClick={() => handleTogglePreview(newRJAudioUrl)}
                        className="p-2 rounded-xl bg-[#FFD6E7] text-[#6D2E46] text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        {isPlayingPreview ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>Preview</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white font-bold text-xs uppercase tracking-wider shadow-xs cursor-pointer"
                  >
                    Add RJ Voice Message
                  </button>
                </form>

                {/* Existing Between-Song RJ Clips List */}
                {draftRjVoices.betweenSongClips.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#FFD6E7]">
                    <h5 className="text-[11px] font-bold text-[#6D2E46]">
                      Existing RJ Clips ({draftRjVoices.betweenSongClips.length})
                    </h5>
                    {draftRjVoices.betweenSongClips.map((clip) => (
                      <div
                        key={clip.id}
                        className="p-2.5 rounded-xl bg-white border border-[#FFD6E7] flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#4A3E3D]">{clip.title}</p>
                          <p className="text-[10px] text-[#8B7368] italic">"{clip.transcript}"</p>
                        </div>
                        <div className="flex items-center gap-1">
                          {clip.audioUrl && (
                            <button
                              onClick={() => handleTogglePreview(clip.audioUrl!)}
                              className="p-1.5 rounded bg-pink-100 text-[#6D2E46]"
                            >
                              <Play className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteRJClip(clip.id)}
                            className="p-1.5 rounded bg-rose-100 text-rose-600"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Ending Voice Message */}
              <div className="p-4 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] space-y-3">
                <h4 className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
                  <Mic className="w-4 h-4 text-[#FF9A9A]" />
                  <span>RJ Ending Voice Note</span>
                </h4>

                <textarea
                  value={draftRjVoices.endingTranscript || ''}
                  onChange={(e) =>
                    setDraftRjVoices({ ...draftRjVoices, endingTranscript: e.target.value })
                  }
                  placeholder="Transcript spoken at ending..."
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                />

                <div className="flex items-center gap-3">
                  <label className="px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs font-bold text-[#6D2E46] flex items-center gap-2 cursor-pointer hover:bg-pink-50">
                    <Upload className="w-4 h-4 text-[#FF9A9A]" />
                    <span>
                      {draftRjVoices.endingAudioUrl ? '✓ Custom Ending Voice Loaded' : 'Upload Ending Audio'}
                    </span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={(e) =>
                        handleFileUpload(e, 'endings', (url) =>
                          setDraftRjVoices({ ...draftRjVoices, endingAudioUrl: url })
                        )
                      }
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: RADIO CONFIGURATION */}
          {activeTab === 'radio' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] space-y-3">
                <h4 className="text-xs font-bold text-[#6D2E46]">Global Radio Settings</h4>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-[#8B7368] block">Station Name:</label>
                  <input
                    type="text"
                    value={draftRadioConfig.stationName}
                    onChange={(e) =>
                      setDraftRadioConfig({ ...draftRadioConfig, stationName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-[#8B7368] block">Station Subtitle:</label>
                  <input
                    type="text"
                    value={draftRadioConfig.subtitle}
                    onChange={(e) =>
                      setDraftRadioConfig({ ...draftRadioConfig, subtitle: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-[#8B7368] block">ON AIR Badge Text:</label>
                  <input
                    type="text"
                    value={draftRadioConfig.onAirText}
                    onChange={(e) =>
                      setDraftRadioConfig({ ...draftRadioConfig, onAirText: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-[#8B7368] block">Welcome Broadcast Sentence List (one per line):</label>
                  <textarea
                    value={draftRadioConfig.welcomeSentences.join('\n')}
                    onChange={(e) =>
                      setDraftRadioConfig({
                        ...draftRadioConfig,
                        welcomeSentences: e.target.value.split('\n').filter((s) => s.trim().length > 0),
                      })
                    }
                    rows={6}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs focus:outline-none font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: APPEARANCE CONFIGURATION */}
          {activeTab === 'appearance' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] space-y-4">
                <h4 className="text-xs font-bold text-[#6D2E46]">Visual Theme & Animation Options</h4>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-[#8B7368] block">Background Color Scheme:</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'cream-pastel', label: 'Warm Cream Pastel 🥐' },
                      { id: 'twilight-rose', label: 'Twilight Rose 🌸' },
                      { id: 'sunset-gold', label: 'Sunset Gold 🌅' },
                      { id: 'mint-soft', label: 'Soft Mint 🌿' },
                    ].map((scheme) => (
                      <button
                        key={scheme.id}
                        onClick={() =>
                          setDraftAppearanceConfig({
                            ...draftAppearanceConfig,
                            bgColorScheme: scheme.id,
                          })
                        }
                        className={`p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          draftAppearanceConfig.bgColorScheme === scheme.id
                            ? 'bg-[#FF9A9A] text-white border-white shadow-xs'
                            : 'bg-white text-[#4A3E3D] border-[#FFD6E7]'
                        }`}
                      >
                        {scheme.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-[#8B7368] block">Floating Emoji Density:</label>
                  <div className="flex gap-2">
                    {(['low', 'medium', 'high'] as const).map((density) => (
                      <button
                        key={density}
                        onClick={() =>
                          setDraftAppearanceConfig({
                            ...draftAppearanceConfig,
                            emojiDensity: density,
                          })
                        }
                        className={`flex-1 py-2 rounded-xl border text-xs font-bold capitalize transition-all cursor-pointer ${
                          draftAppearanceConfig.emojiDensity === density
                            ? 'bg-[#FF9A9A] text-white border-white shadow-xs'
                            : 'bg-white text-[#4A3E3D] border-[#FFD6E7]'
                        }`}
                      >
                        {density}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#FFD6E7]">
                  <span className="text-xs font-bold text-[#6D2E46]">Enable Rain Animation</span>
                  <input
                    type="checkbox"
                    checked={draftAppearanceConfig.enableRain}
                    onChange={(e) =>
                      setDraftAppearanceConfig({
                        ...draftAppearanceConfig,
                        enableRain: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#FF9A9A] cursor-pointer"
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-[#FFD6E7]">
                  <label className="text-[11px] font-bold text-[#8B7368] block">Animation Speed:</label>
                  <div className="flex gap-2">
                    {(['slow', 'normal', 'fast'] as const).map((speed) => (
                      <button
                        key={speed}
                        onClick={() =>
                          setDraftAppearanceConfig({
                            ...draftAppearanceConfig,
                            animationSpeed: speed,
                          })
                        }
                        className={`flex-1 py-2 rounded-xl border text-xs font-bold capitalize transition-all cursor-pointer ${
                          (draftAppearanceConfig.animationSpeed || 'normal') === speed
                            ? 'bg-[#FF9A9A] text-white border-white shadow-xs'
                            : 'bg-white text-[#4A3E3D] border-[#FFD6E7]'
                        }`}
                      >
                        {speed}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#FFD6E7]">
                  <span className="text-xs font-bold text-[#6D2E46]">Enable Sparkles Effect</span>
                  <input
                    type="checkbox"
                    checked={draftAppearanceConfig.enableSparkles}
                    onChange={(e) =>
                      setDraftAppearanceConfig({
                        ...draftAppearanceConfig,
                        enableSparkles: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#FF9A9A] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB: HANDWRITTEN LOVE LETTER EDITOR */}
          {activeTab === 'letter' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
                    <Heart className="w-4 h-4 text-[#FF9A9A] fill-current" />
                    <span>Edit Handwritten Love Letter</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsPreviewLetterOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white text-xs font-bold shadow-xs flex items-center gap-1 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Preview Letter 💌</span>
                  </button>
                </div>

                {/* Letter Header Information */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-white border border-[#FFD6E7]">
                  <div>
                    <label className="text-[11px] font-bold text-[#8B7368] block mb-1">Letter Title:</label>
                    <input
                      type="text"
                      value={draftGiftSettings.loveLetter?.title || ''}
                      onChange={(e) => handleUpdateLetterField('title', e.target.value)}
                      placeholder="My Dearest Love"
                      className="w-full px-3 py-1.5 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs font-bold text-[#6D2E46]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#8B7368] block mb-1">Subtitle / Tagline:</label>
                    <input
                      type="text"
                      value={draftGiftSettings.loveLetter?.subtitle || ''}
                      onChange={(e) => handleUpdateLetterField('subtitle', e.target.value)}
                      placeholder="A special letter written with love & music"
                      className="w-full px-3 py-1.5 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs font-medium text-[#6D2E46]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#8B7368] block mb-1">Recipient Name:</label>
                    <input
                      type="text"
                      value={draftGiftSettings.loveLetter?.recipientName || ''}
                      onChange={(e) => handleUpdateLetterField('recipientName', e.target.value)}
                      placeholder="My Sweet Froggy"
                      className="w-full px-3 py-1.5 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs text-[#6D2E46]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#8B7368] block mb-1">Sender Name / Signature:</label>
                    <input
                      type="text"
                      value={draftGiftSettings.loveLetter?.senderName || ''}
                      onChange={(e) => handleUpdateLetterField('senderName', e.target.value)}
                      placeholder="Always yours, Mendhak 🐸"
                      className="w-full px-3 py-1.5 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs text-[#6D2E46]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#8B7368] block mb-1">Date / Place Tagline:</label>
                    <input
                      type="text"
                      value={draftGiftSettings.loveLetter?.dateStr || ''}
                      onChange={(e) => handleUpdateLetterField('dateStr', e.target.value)}
                      placeholder="Forever & Always • Mendhak FM Studio"
                      className="w-full px-3 py-1.5 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs text-[#6D2E46]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#8B7368] block mb-1">Background Music Preset:</label>
                    <select
                      value={draftGiftSettings.loveLetter?.bgMusicPreset || 'soft_piano'}
                      onChange={(e) => handleUpdateLetterField('bgMusicPreset', e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs font-bold text-[#6D2E46]"
                    >
                      <option value="soft_piano">🎹 Soft Piano Melodies</option>
                      <option value="gentle_chimes">🔔 Gentle Romantic Chimes</option>
                      <option value="lofi_breeze">🍃 Lofi Breeze Synthesizer</option>
                      <option value="none">🔇 Silent (No Background Music)</option>
                    </select>
                  </div>
                </div>

                {/* Pages List */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-bold text-[#6D2E46] flex items-center gap-1">
                      <span>Letter Pages ({draftGiftSettings.loveLetter?.pages.length || 0})</span>
                    </h5>
                    <button
                      type="button"
                      onClick={handleAddLetterPage}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer flex items-center gap-1 shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add New Page</span>
                    </button>
                  </div>

                  {(draftGiftSettings.loveLetter?.pages || []).map((page, index) => (
                    <div
                      key={page.id}
                      className="p-3 rounded-xl bg-white border border-[#FFD6E7] space-y-2 shadow-2xs"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-pink-100">
                        <span className="text-xs font-extrabold text-[#FF9A9A]">
                          Page {index + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveLetterPage(index, 'up')}
                            disabled={index === 0}
                            className="p-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-600 disabled:opacity-30 cursor-pointer"
                            title="Move Page Up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveLetterPage(index, 'down')}
                            disabled={index === (draftGiftSettings.loveLetter?.pages.length || 0) - 1}
                            className="p-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-600 disabled:opacity-30 cursor-pointer"
                            title="Move Page Down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLetterPage(index)}
                            className="p-1 rounded bg-red-100 hover:bg-red-200 text-red-600 cursor-pointer"
                            title="Delete Page"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <div className="sm:col-span-3">
                          <label className="text-[10px] font-bold text-[#8B7368] block">Page Title:</label>
                          <input
                            type="text"
                            value={page.title}
                            onChange={(e) => handleUpdateLetterPage(index, 'title', e.target.value)}
                            placeholder="e.g., Chapter 1"
                            className="w-full px-2.5 py-1 rounded-lg bg-[#FFF8EE] border border-[#FFD6E7] text-xs font-bold text-[#6D2E46]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-[#8B7368] block">Emoji:</label>
                          <input
                            type="text"
                            value={page.illustrationEmoji || ''}
                            onChange={(e) => handleUpdateLetterPage(index, 'illustrationEmoji', e.target.value)}
                            placeholder="🌸"
                            className="w-full px-2.5 py-1 rounded-lg bg-[#FFF8EE] border border-[#FFD6E7] text-xs text-center"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-[#8B7368] block">Page Message Content:</label>
                        <textarea
                          rows={3}
                          value={page.content}
                          onChange={(e) => handleUpdateLetterPage(index, 'content', e.target.value)}
                          placeholder="Write the handwritten text for this page..."
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#FFF8EE] border border-[#FFD6E7] text-xs text-[#5A4A42] leading-relaxed font-serif-love"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* P.S. Note */}
                <div className="p-3 rounded-xl bg-white border border-[#FFD6E7] space-y-1">
                  <label className="text-[11px] font-bold text-[#8B7368] block">P.S. Note (End of Letter):</label>
                  <input
                    type="text"
                    value={draftGiftSettings.loveLetter?.psNote || ''}
                    onChange={(e) => handleUpdateLetterField('psNote', e.target.value)}
                    placeholder="P.S. Whenever you miss me, just turn on Mendhak FM!"
                    className="w-full px-3 py-1.5 rounded-xl bg-[#FFF8EE] border border-[#FFD6E7] text-xs italic text-[#6D2E46]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: ARTWORK MANAGER */}
          {activeTab === 'artwork' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] space-y-4">
                <h4 className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
                  <Image className="w-4 h-4 text-[#FF9A9A]" />
                  <span>Station Artwork & Image Customization</span>
                </h4>

                {/* Upload Background Image */}
                <div className="space-y-2 p-3 rounded-xl bg-white border border-[#FFD6E7]">
                  <label className="text-[11px] font-bold text-[#8B7368] block">Custom Background Image:</label>
                  {draftAppearanceConfig.bgImageUrl && (
                    <img
                      src={draftAppearanceConfig.bgImageUrl}
                      alt="Custom Background Preview"
                      className="w-full h-24 object-cover rounded-xl border border-pink-200 mb-2"
                    />
                  )}
                  <label className="px-3 py-2 rounded-xl bg-pink-50 hover:bg-pink-100 border border-[#FFD6E7] text-xs font-bold text-[#6D2E46] flex items-center justify-center gap-2 cursor-pointer transition-colors">
                    <Upload className="w-4 h-4 text-[#FF9A9A]" />
                    <span>Upload Custom Background</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleFileUpload(e, 'artwork', (url) =>
                          setDraftAppearanceConfig({ ...draftAppearanceConfig, bgImageUrl: url })
                        )
                      }
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Upload Vintage Radio Artwork */}
                <div className="space-y-2 p-3 rounded-xl bg-white border border-[#FFD6E7]">
                  <label className="text-[11px] font-bold text-[#8B7368] block">Vintage Radio Display Artwork:</label>
                  {draftAppearanceConfig.radioArtworkUrl && (
                    <img
                      src={draftAppearanceConfig.radioArtworkUrl}
                      alt="Radio Artwork Preview"
                      className="w-full h-28 object-cover rounded-xl border border-pink-200 mb-2"
                    />
                  )}
                  <label className="px-3 py-2 rounded-xl bg-pink-50 hover:bg-pink-100 border border-[#FFD6E7] text-xs font-bold text-[#6D2E46] flex items-center justify-center gap-2 cursor-pointer transition-colors">
                    <Upload className="w-4 h-4 text-[#FF9A9A]" />
                    <span>Upload Radio Display Cover</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleFileUpload(e, 'artwork', (url) =>
                          setDraftAppearanceConfig({ ...draftAppearanceConfig, radioArtworkUrl: url })
                        )
                      }
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: SECURITY & ADMIN PASSWORD */}
          {activeTab === 'security' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FFF8EE] border border-[#FFD6E7] space-y-3">
                <h4 className="text-xs font-bold text-[#6D2E46] flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-[#FF9A9A]" />
                  <span>Change Secret Admin Password</span>
                </h4>

                <form onSubmit={handleSavePassword} className="space-y-3">
                  <input
                    type="text"
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder="Enter new admin password"
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#FFD6E7] text-xs font-mono focus:outline-none"
                    required
                  />

                  {passwordSavedNotice && (
                    <p className="text-xs text-emerald-600 font-bold bg-emerald-50 p-2 rounded-xl text-center border border-emerald-200">
                      ✓ Admin password updated in draft! Click "Publish Broadcast" to activate.
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    Update Admin Password (Draft)
                  </button>
                </form>

                <p className="text-[10px] text-[#8B7368] italic mt-2">
                  Draft Admin Password: <span className="font-mono font-bold text-[#6D2E46]">{draftRadioConfig.adminPassword}</span>
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-[#FFF8EE] border-t border-gray-100 flex items-center justify-between text-xs">
          <span className="text-[10px] text-[#8B7368] font-bold">
            Draft changes held safely until published
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-[#4A3E3D] font-bold cursor-pointer transition-colors"
            >
              Close Admin
            </button>
            <button
              onClick={handlePublishBroadcast}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF9A9A] to-[#FF8282] text-white font-bold cursor-pointer hover:opacity-95 shadow-xs flex items-center gap-1.5 active:scale-95 transition-transform"
            >
              <Radio className="w-4 h-4 text-white" />
              <span>📻 Publish Broadcast</span>
            </button>
          </div>
        </div>

        {/* Live Broadcast Test Modal Overlay */}
        <AnimatePresence>
          {isPreviewModalOpen && (
            <motion.div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="w-full max-w-md glass-panel bg-white/95 rounded-3xl p-5 border border-white shadow-2xl space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#FFD6E7]">
                  <div className="flex items-center gap-2">
                    <Radio className="w-5 h-5 text-[#FF9A9A] animate-pulse" />
                    <h3 className="text-sm font-bold text-[#6D2E46]">
                      📻 Live Broadcast Sequence Preview Test
                    </h3>
                  </div>
                  <button
                    onClick={() => setIsPreviewModalOpen(false)}
                    className="text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-3 bg-[#FFF8EE] rounded-2xl border border-[#FFD6E7] space-y-2 text-xs">
                  <div className="flex justify-between items-center font-bold text-[#6D2E46]">
                    <span>Broadcast Station:</span>
                    <span>{draftStations[selectedStationIndex]?.name || 'Default Station'}</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] text-[#8B7368]">
                    <span>Total Songs in Draft:</span>
                    <span>{draftStations[selectedStationIndex]?.playlist.length || 0} Tracks</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] text-[#8B7368]">
                    <span>Emotional Messages Configured:</span>
                    <span>{draftMessages.length} Messages</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] text-[#8B7368]">
                    <span>RJ Voice Intro Status:</span>
                    <span className="font-bold text-emerald-600">
                      {draftRjVoices.introVoiceUrl ? '✓ Intro Voice Loaded' : 'Synthesized Voice'}
                    </span>
                  </div>
                </div>

                {/* Simulated Timeline Sequence */}
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  <div className="p-2.5 rounded-xl bg-pink-50 border border-pink-200 flex items-center gap-2 text-xs text-[#6D2E46] font-bold">
                    <Mic className="w-4 h-4 text-[#FF9A9A]" />
                    <span>1. Intro Host Greeting ({draftRjVoices.introVoiceTitle || 'Welcome Voice'})</span>
                  </div>

                  {draftStations[selectedStationIndex]?.playlist.map((tr, i) => (
                    <React.Fragment key={tr.id || i}>
                      <div className="p-2.5 rounded-xl bg-white border border-[#FFD6E7] flex items-center justify-between text-xs text-[#4A3E3D]">
                        <div className="flex items-center gap-2">
                          <Music className="w-4 h-4 text-[#FF9A9A]" />
                          <span>{i + 2}. {tr.title} ({tr.artist})</span>
                        </div>
                        <span className="text-[10px] font-mono text-[#8B7368]">{tr.duration}</span>
                      </div>

                      {draftMessages[i] && (
                        <div className="p-2 rounded-xl bg-purple-50 border border-purple-200 text-[11px] text-purple-800 italic flex items-center gap-1.5 ml-3">
                          <Sparkles className="w-3.5 h-3.5 text-purple-500" />
                          <span>Message Interlude: "{draftMessages[i].quote}"</span>
                        </div>
                      )}
                    </React.Fragment>
                  ))}

                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-900 font-bold">
                    <Mic className="w-4 h-4 text-amber-500" />
                    <span>Ending. Outro Voice ({draftRjVoices.endingVoiceTitle || 'Goodnight Voice'})</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    onClick={() => {
                      setIsPreviewModalOpen(false);
                      handlePublishBroadcast();
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white font-bold text-xs uppercase tracking-wider shadow-sm cursor-pointer"
                  >
                    🚀 Publish Draft to Audience
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Love Letter Preview Modal */}
        <LoveLetterModal
          isOpen={isPreviewLetterOpen}
          onClose={() => setIsPreviewLetterOpen(false)}
          giftSettings={draftGiftSettings}
        />
      </motion.div>
    </div>
  );
};
