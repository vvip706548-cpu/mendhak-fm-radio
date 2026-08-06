import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Upload,
  Music,
  CheckCircle2,
  AlertCircle,
  Play,
  Pause,
  Trash2,
  Copy,
  ExternalLink,
  Lock,
  ArrowLeft,
  Sparkles,
  Radio,
  RefreshCw,
  FolderPlus,
  ShieldCheck,
} from 'lucide-react';
import {
  bulkUploadSongsToFirebase,
  deleteSongFromFirestore,
  subscribeToFirestoreSongs,
  authenticateAdmin,
} from '../lib/firebase';
import { Track, RadioStation, RadioConfig } from '../types';
import { triggerHaptic } from '../utils/haptics';

interface AdminUploadPageProps {
  isOpen: boolean;
  onClose: () => void;
  stations: RadioStation[];
  onSaveStations: (updated: RadioStation[]) => void;
  radioConfig: RadioConfig;
}

export const AdminUploadPage: React.FC<AdminUploadPageProps> = ({
  isOpen,
  onClose,
  stations,
  onSaveStations,
  radioConfig,
}) => {
  const [passcode, setPasscode] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('mendhak_fm_admin_authed') === 'true';
  });
  const [passcodeError, setPasscodeError] = useState('');

  // Upload State
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentUploadFile, setCurrentUploadFile] = useState('');
  const [uploadStatusMsg, setUploadStatusMsg] = useState('');
  const [uploadStats, setUploadStats] = useState<{
    success: number;
    failed: number;
    failedList?: { name: string; error: string }[];
  } | null>(null);

  // Playlist & Test Playback
  const [playlist, setPlaylist] = useState<Track[]>(() => stations[0]?.playlist || []);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Subscribe to live Firestore songs
  useEffect(() => {
    if (!isOpen) return;

    const unsub = subscribeToFirestoreSongs((firestoreSongs) => {
      if (firestoreSongs && firestoreSongs.length > 0) {
        setPlaylist(firestoreSongs);
        const updated = JSON.parse(JSON.stringify(stations));
        if (updated[0]) {
          updated[0].playlist = firestoreSongs;
          onSaveStations(updated);
        }
      }
    });

    return () => unsub();
  }, [isOpen]);

  // Clean up audio on unmount or close
  useEffect(() => {
    return () => {
      if (audioElement) {
        audioElement.pause();
        audioElement.src = '';
      }
    };
  }, [audioElement]);

  if (!isOpen) return null;

  // Handle Passcode Auth
  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPassword = radioConfig.adminPassword || 'mendhak123';
    if (passcode.trim() === targetPassword.trim()) {
      await authenticateAdmin();
      setIsAuthenticated(true);
      localStorage.setItem('mendhak_fm_admin_authed', 'true');
      setPasscodeError('');
      triggerHaptic('success');
    } else {
      setPasscodeError('Incorrect admin passcode. Please try again.');
      triggerHaptic('heavy');
    }
  };

  // Direct Mobile Bookmark Link
  const mobileBookmarkUrl = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}#upload` : '';

  const handleCopyBookmarkLink = () => {
    if (navigator.clipboard && mobileBookmarkUrl) {
      navigator.clipboard.writeText(mobileBookmarkUrl);
      setCopiedLink(true);
      triggerHaptic('light');
      setTimeout(() => setCopiedLink(false), 3000);
    }
  };

  // Bulk File Selection Handler
  const handleFileSelect = async (files: File[]) => {
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setUploadProgress(0);
    setUploadStats(null);
    setUploadStatusMsg(`Preparing upload for ${files.length} audio file(s)...`);

    try {
      const { successfulTracks, failedFiles } = await bulkUploadSongsToFirebase(
        files,
        playlist.length,
        (currentIdx, totalFiles, filePct, currentFileName, statusMsg) => {
          const overallPct = Math.round(((currentIdx + filePct / 100) / totalFiles) * 100);
          setUploadProgress(overallPct);
          setCurrentUploadFile(currentFileName);
          setUploadStatusMsg(`[${currentIdx + 1}/${totalFiles}] ${statusMsg}`);
        }
      );

      setIsUploading(false);
      setUploadProgress(100);
      setUploadStats({
        success: successfulTracks.length,
        failed: failedFiles.length,
        failedList: failedFiles,
      });

      if (successfulTracks.length > 0) {
        const updatedStations = JSON.parse(JSON.stringify(stations));
        const targetStation = updatedStations[0] || { playlist: [] };
        if (!targetStation.playlist) targetStation.playlist = [];

        for (const track of successfulTracks) {
          const exists = targetStation.playlist.some((t: Track) => t.id === track.id || t.audioUrl === track.audioUrl);
          if (!exists) targetStation.playlist.push(track);
        }

        setPlaylist(targetStation.playlist);
        onSaveStations(updatedStations);
        triggerHaptic('success');
      }
    } catch (err: any) {
      console.error('Bulk upload error:', err);
      setIsUploading(false);
      setUploadStatusMsg(`Upload failed: ${err?.message || err}`);
      setUploadStats({
        success: 0,
        failed: files.length,
        failedList: files.map((f) => ({ name: f.name, error: err?.message || String(err) })),
      });
      triggerHaptic('heavy');
    }
  };

  // Test Track Audio Playback
  const handleTogglePlayback = (track: Track) => {
    if (!track.audioUrl) return;

    if (playingTrackId === track.id) {
      if (audioElement) {
        audioElement.pause();
      }
      setPlayingTrackId(null);
    } else {
      if (audioElement) {
        audioElement.pause();
      }
      const newAudio = new Audio(track.audioUrl);
      newAudio.play().catch((e) => console.warn('Audio test play error:', e));
      newAudio.onended = () => setPlayingTrackId(null);
      setAudioElement(newAudio);
      setPlayingTrackId(track.id);
      triggerHaptic('light');
    }
  };

  // Delete Song
  const handleDeleteTrack = async (track: Track, index: number) => {
    if (!confirm(`Are you sure you want to delete "${track.title}"?`)) return;

    if (track.id) {
      await deleteSongFromFirestore(track.id);
    }

    const updatedPlaylist = [...playlist];
    updatedPlaylist.splice(index, 1);
    setPlaylist(updatedPlaylist);

    const updatedStations = JSON.parse(JSON.stringify(stations));
    if (updatedStations[0]) {
      updatedStations[0].playlist = updatedPlaylist;
      onSaveStations(updatedStations);
    }
    triggerHaptic('medium');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#FFF8EE] dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col min-h-screen">
      {/* Header Bar */}
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-[#FFD6E7] dark:border-slate-800 px-4 py-3 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-pink-50 dark:bg-slate-800 hover:bg-pink-100 dark:hover:bg-slate-700 text-[#6D2E46] dark:text-pink-200 transition-colors cursor-pointer"
            title="Back to Station"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#FF9A9A] to-[#FFD6E7] flex items-center justify-center text-white shadow-xs">
              <Radio className="w-4 h-4 text-[#6D2E46]" />
            </div>
            <div>
              <h1 className="text-base font-bold text-[#6D2E46] dark:text-pink-200 leading-none">
                Mendhak FM Mobile Admin
              </h1>
              <p className="text-[11px] text-pink-500 dark:text-pink-400 font-medium mt-0.5">
                Bulk Audio Upload & Storage Manager
              </p>
            </div>
          </div>
        </div>

        {isAuthenticated && (
          <button
            onClick={handleCopyBookmarkLink}
            className="px-3 py-1.5 rounded-xl bg-pink-100 dark:bg-slate-800 hover:bg-pink-200 dark:hover:bg-slate-700 text-[#6D2E46] dark:text-pink-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
            title="Copy bookmark link for phone"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copiedLink ? 'Copied Link!' : 'Bookmark URL'}</span>
          </button>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-3xl w-full mx-auto p-4 md:p-6 space-y-6">
        {!isAuthenticated ? (
          /* Passcode Challenge Screen */
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 border border-[#FFD6E7] dark:border-slate-800 shadow-xl max-w-md mx-auto my-12 text-center"
          >
            <div className="w-16 h-16 rounded-2xl bg-pink-100 dark:bg-slate-800 text-[#FF9A9A] flex items-center justify-center mx-auto mb-4 shadow-inner">
              <Lock className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-[#6D2E46] dark:text-pink-200 mb-2">
              Admin Access Required
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-6">
              Enter the Mendhak FM admin passcode to upload songs directly from your phone.
            </p>

            <form onSubmit={handlePasscodeSubmit} className="space-y-4">
              <div>
                <input
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter Admin Passcode"
                  className="w-full px-4 py-3 rounded-2xl border border-[#FFD6E7] dark:border-slate-700 bg-pink-50/50 dark:bg-slate-800 text-center text-lg font-bold tracking-widest text-[#6D2E46] dark:text-pink-200 focus:outline-none focus:ring-2 focus:ring-[#FF9A9A]"
                  autoFocus
                />
                {passcodeError && (
                  <p className="text-xs text-rose-500 font-medium mt-2 flex items-center justify-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>{passcodeError}</span>
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white font-bold text-sm shadow-md transition-transform active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Unlock Mobile Admin</span>
              </button>
            </form>
          </motion.div>
        ) : (
          /* Authenticated Admin Upload Interface */
          <div className="space-y-6">
            {/* Mobile Link Banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-pink-50 to-amber-50 dark:from-slate-900 dark:to-slate-800 border border-[#FFD6E7] dark:border-slate-800 flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-[#FF9A9A] shrink-0" />
                <div>
                  <h3 className="text-xs font-bold text-[#6D2E46] dark:text-pink-200">
                    Phone Bookmark Link Active
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Bookmark <code className="px-1 bg-white dark:bg-slate-800 rounded font-mono">#upload</code> on your phone browser to open this page anytime.
                  </p>
                </div>
              </div>
              <button
                onClick={handleCopyBookmarkLink}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-pink-100 dark:hover:bg-slate-700 text-[#6D2E46] dark:text-pink-200 text-xs font-bold border border-[#FFD6E7] dark:border-slate-700 shrink-0 cursor-pointer shadow-2xs"
              >
                {copiedLink ? 'Copied!' : 'Copy URL'}
              </button>
            </div>

            {/* Mobile Bulk File Upload Box */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#FFD6E7] dark:border-slate-800 shadow-md">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <FolderPlus className="w-5 h-5 text-[#FF9A9A]" />
                  <h2 className="text-sm font-bold text-[#6D2E46] dark:text-pink-200">
                    Bulk Song Upload (Unlimited Songs)
                  </h2>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-pink-100 dark:bg-slate-800 text-[10px] font-bold text-[#6D2E46] dark:text-pink-200">
                  Firebase Storage & Firestore
                </span>
              </div>

              {/* Mobile File Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  const rawFiles: File[] = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
                  const audioFiles: File[] = rawFiles.filter((f) => f.type.startsWith('audio/'));
                  if (audioFiles.length > 0) handleFileSelect(audioFiles);
                }}
                className={`relative border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
                  isDragOver
                    ? 'border-[#FF9A9A] bg-pink-50/80 dark:bg-slate-800/80 scale-[0.99]'
                    : 'border-pink-200 dark:border-slate-800 bg-pink-50/30 dark:bg-slate-900/50'
                }`}
              >
                <input
                  type="file"
                  multiple
                  accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
                  onChange={(e) => {
                    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
                    if (files.length > 0) handleFileSelect(files);
                    e.target.value = '';
                  }}
                  disabled={isUploading}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />

                <div className="w-14 h-14 rounded-2xl bg-pink-100 dark:bg-slate-800 text-[#FF9A9A] flex items-center justify-center mx-auto mb-3 shadow-inner">
                  <Upload className={`w-7 h-7 ${isUploading ? 'animate-bounce' : ''}`} />
                </div>

                <p className="text-sm font-bold text-[#6D2E46] dark:text-pink-200 mb-1">
                  Tap to Select Audio Files from Phone
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Select multiple MP3, WAV, M4A or AAC files at once. Embedded album art & ID3 titles will be extracted automatically!
                </p>

                <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white font-bold text-xs shadow-sm pointer-events-none">
                  <Music className="w-4 h-4" />
                  <span>{isUploading ? 'Uploading Audio Files...' : 'Choose Multiple Files'}</span>
                </div>
              </div>

              {/* Real-time Upload Progress Bar */}
              {isUploading && (
                <div className="mt-5 p-4 rounded-2xl bg-pink-50/80 dark:bg-slate-800/80 border border-pink-200 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[#6D2E46] dark:text-pink-200">
                    <span className="truncate max-w-[200px]">{currentUploadFile || 'Processing files...'}</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-pink-200 dark:bg-slate-700 overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-[#FF9A9A] to-[#FF8282] rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${uploadProgress}%` }}
                      transition={{ duration: 0.2 }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                    {uploadStatusMsg}
                  </p>
                </div>
              )}

              {/* Upload Completion Stats */}
              {uploadStats && !isUploading && (
                <div className="mt-4 space-y-2">
                  {uploadStats.success > 0 && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-200">
                      <div className="flex items-center gap-2 font-bold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        <span>
                          Successfully uploaded {uploadStats.success} song(s) to Firebase Storage & Firestore!
                        </span>
                      </div>
                    </div>
                  )}

                  {uploadStats.failedList && uploadStats.failedList.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 space-y-2">
                      <div className="font-bold flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{uploadStats.failedList.length} file(s) failed to upload:</span>
                      </div>
                      <ul className="list-disc pl-5 space-y-1 text-[11px] font-mono leading-relaxed">
                        {uploadStats.failedList.map((item, idx) => (
                          <li key={idx}>
                            <strong className="text-slate-900 dark:text-slate-100">{item.name}:</strong>{' '}
                            <span className="text-rose-700 dark:text-rose-300">{item.error}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Live Playlist & Test Playback Manager */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#FFD6E7] dark:border-slate-800 shadow-md">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Music className="w-5 h-5 text-[#FF9A9A]" />
                  <h2 className="text-sm font-bold text-[#6D2E46] dark:text-pink-200">
                    Live Station Playlist ({playlist.length} Songs)
                  </h2>
                </div>
                <button
                  onClick={async () => {
                    const unsub = subscribeToFirestoreSongs((songs) => setPlaylist(songs));
                    setTimeout(() => unsub(), 2000);
                  }}
                  className="p-1.5 rounded-lg hover:bg-pink-100 dark:hover:bg-slate-800 text-pink-600 transition-colors"
                  title="Refresh Playlist"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              {playlist.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-xs">
                  No songs in playlist yet. Use the bulk uploader above to add songs from your phone!
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                  {playlist.map((track, idx) => {
                    const isPlaying = playingTrackId === track.id;
                    return (
                      <div
                        key={track.id || idx}
                        className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                          isPlaying
                            ? 'bg-pink-100/80 dark:bg-slate-800 border-[#FF9A9A] shadow-xs'
                            : 'bg-pink-50/30 dark:bg-slate-800/40 border-pink-100 dark:border-slate-800 hover:bg-pink-50 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {/* Cover Thumbnail */}
                          <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-pink-200 dark:border-slate-700">
                            <img
                              src={track.coverArtUrl || '/assets/covers/frog-couple.png'}
                              alt={track.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = '/assets/covers/frog-couple.png';
                              }}
                            />
                            {/* Quick Test Play Overlay */}
                            <button
                              onClick={() => handleTogglePlayback(track)}
                              className="absolute inset-0 bg-black/40 flex items-center justify-center text-white opacity-90 hover:opacity-100 transition-opacity cursor-pointer"
                              title="Test Audio Playback"
                            >
                              {isPlaying ? (
                                <Pause className="w-5 h-5 text-pink-300" />
                              ) : (
                                <Play className="w-5 h-5 fill-white ml-0.5" />
                              )}
                            </button>
                          </div>

                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-bold text-[#6D2E46] dark:text-pink-200 truncate">
                              {idx + 1}. {track.title}
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {track.artist} • {track.duration}
                            </p>
                          </div>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleTogglePlayback(track)}
                            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition-transform active:scale-95 ${
                              isPlaying
                                ? 'bg-pink-600 text-white'
                                : 'bg-pink-100 dark:bg-slate-700 text-[#6D2E46] dark:text-pink-200 hover:bg-pink-200'
                            }`}
                          >
                            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            <span>{isPlaying ? 'Playing' : 'Test'}</span>
                          </button>

                          <button
                            onClick={() => handleDeleteTrack(track, idx)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Delete Song"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
