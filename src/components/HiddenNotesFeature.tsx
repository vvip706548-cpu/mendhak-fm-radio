import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  Heart,
  Mail,
  Key,
  Clover,
  Star,
  Send,
  X,
  PlusCircle,
  Eye,
  MessageCircle,
  BookmarkCheck,
  Radio,
  HelpCircle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { HiddenStationNote, RadioStation } from '../types';
import { submitHiddenNote, likeHiddenNote, subscribeToHiddenNotes } from '../lib/firebase';
import { audioSynth } from '../utils/audioSynth';

interface HiddenNotesFeatureProps {
  currentStation: RadioStation;
  stations: RadioStation[];
  listenerName?: string;
}

export const HiddenNotesFeature: React.FC<HiddenNotesFeatureProps> = ({
  currentStation,
  stations,
  listenerName = 'Mendhak Listener',
}) => {
  const [allNotes, setAllNotes] = useState<HiddenStationNote[]>([]);
  const [activeFloatingNote, setActiveFloatingNote] = useState<HiddenStationNote | null>(null);
  const [selectedDiscoveredNote, setSelectedDiscoveredNote] = useState<HiddenStationNote | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCollectionOpen, setIsCollectionOpen] = useState(false);
  const [discoveredNoteIds, setDiscoveredNoteIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mendhak_discovered_notes') || '[]');
    } catch {
      return [];
    }
  });

  // Create Form State
  const [targetStationId, setTargetStationId] = useState<string>(currentStation.id);
  const [authorName, setAuthorName] = useState<string>(listenerName || '');
  const [noteMessage, setNoteMessage] = useState<string>('');
  const [noteHint, setNoteHint] = useState<string>('');
  const [iconStyle, setIconStyle] = useState<HiddenStationNote['iconStyle']>('envelope');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccessMsg, setSubmitSuccessMsg] = useState<string | null>(null);

  // Sync real-time hidden notes
  useEffect(() => {
    const unsubscribe = subscribeToHiddenNotes((notes) => {
      setAllNotes(notes);
    });
    return () => unsubscribe();
  }, []);

  // Update target station whenever current tuned station changes
  useEffect(() => {
    if (currentStation) {
      setTargetStationId(currentStation.id);
    }
  }, [currentStation.id]);

  // Random floating note spawner logic for currently tuned station
  useEffect(() => {
    // Filter notes relevant to current station or 'all'
    const stationNotes = allNotes.filter(
      (n) => n.stationId === currentStation.id || n.stationId === 'all' || n.stationFrequency === currentStation.frequency
    );

    if (stationNotes.length === 0) {
      setActiveFloatingNote(null);
      return;
    }

    // Spawn initial note after 3 seconds, then float a random note periodically
    const spawnRandomNote = () => {
      const randomIdx = Math.floor(Math.random() * stationNotes.length);
      const picked = stationNotes[randomIdx];
      setActiveFloatingNote(picked);
    };

    const timer = setTimeout(spawnRandomNote, 2500);
    const interval = setInterval(spawnRandomNote, 22000); // refresh or change floating note every 22 seconds

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [allNotes, currentStation.id, currentStation.frequency]);

  const handleOpenFloatingNote = (note: HiddenStationNote) => {
    // Play sound chime
    audioSynth.playDiscoveryChime();

    // Trigger celebratory confetti
    try {
      confetti({
        particleCount: 45,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#FF9A9A', '#FFD6E7', '#FFC107', '#4CAF50'],
      });
    } catch {}

    // Save into discovered collection
    if (!discoveredNoteIds.includes(note.id)) {
      const updated = [...discoveredNoteIds, note.id];
      setDiscoveredNoteIds(updated);
      localStorage.setItem('mendhak_discovered_notes', JSON.stringify(updated));
    }

    setSelectedDiscoveredNote(note);
  };

  const handleLikeNote = async (noteId: string) => {
    await likeHiddenNote(noteId);
    audioSynth.playDiscoveryChime();

    if (selectedDiscoveredNote && selectedDiscoveredNote.id === noteId) {
      setSelectedDiscoveredNote({
        ...selectedDiscoveredNote,
        likesCount: (selectedDiscoveredNote.likesCount || 0) + 1,
      });
    }

    setAllNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, likesCount: (n.likesCount || 0) + 1 } : n))
    );
  };

  const handleCreateNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteMessage.trim()) return;

    setIsSubmitting(true);
    const selectedStationObj = stations.find((s) => s.id === targetStationId) || currentStation;

    const success = await submitHiddenNote({
      stationId: targetStationId,
      stationName: selectedStationObj.name,
      stationFrequency: selectedStationObj.frequency,
      authorName: authorName.trim() || 'Anonymous Listener',
      message: noteMessage.trim(),
      hint: noteHint.trim(),
      iconStyle: iconStyle || 'envelope',
    });

    setIsSubmitting(false);

    if (success) {
      audioSynth.playDiscoveryChime();
      try {
        confetti({
          particleCount: 60,
          spread: 80,
          origin: { y: 0.5 },
        });
      } catch {}

      setSubmitSuccessMsg(`Secret note hidden on ${selectedStationObj.name} (${selectedStationObj.frequency} FM)! 💌`);
      setNoteMessage('');
      setNoteHint('');
      setTimeout(() => {
        setSubmitSuccessMsg(null);
        setIsCreateModalOpen(false);
      }, 2000);
    }
  };

  const renderIconBadge = (style?: HiddenStationNote['iconStyle'], size: 'sm' | 'md' | 'lg' = 'md') => {
    const sizeClasses = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';
    switch (style) {
      case 'heart':
        return <Heart className={`${sizeClasses} text-rose-500 fill-rose-400`} />;
      case 'key':
        return <Key className={`${sizeClasses} text-amber-500`} />;
      case 'clover':
        return <Clover className={`${sizeClasses} text-emerald-500`} />;
      case 'star':
        return <Star className={`${sizeClasses} text-yellow-500 fill-yellow-400`} />;
      case 'sparkle':
        return <Sparkles className={`${sizeClasses} text-purple-500`} />;
      case 'frog':
        return <span className={size === 'lg' ? 'text-2xl' : 'text-lg'}>🐸</span>;
      case 'envelope':
      default:
        return <Mail className={`${sizeClasses} text-rose-500`} />;
    }
  };

  // Station notes count for current station
  const currentStationNotesCount = allNotes.filter(
    (n) => n.stationId === currentStation.id || n.stationId === 'all' || n.stationFrequency === currentStation.frequency
  ).length;

  return (
    <>
      {/* ------------------------------------------------------------- */}
      {/* Station Header Bar Action: Hide Secret Note & Discovered Jar */}
      {/* ------------------------------------------------------------- */}
      <div className="w-full flex items-center justify-between gap-2 my-2 px-1">
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="flex-1 py-2 px-3 rounded-2xl bg-gradient-to-r from-[#FFF5E4] to-[#FFE3E3] border border-[#FFD6E7] hover:border-[#FF9A9A] text-[#6D2E46] text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs hover:shadow-xs transition-all cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#FF9A9A] animate-pulse" />
          <span>Hide Secret Note on {currentStation.frequency} FM</span>
        </button>

        <button
          onClick={() => setIsCollectionOpen(true)}
          className="py-2 px-3 rounded-2xl bg-white/80 hover:bg-white border border-[#FFD6E7] text-[#8B7368] text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer relative"
          title="View Secret Notes Jar"
        >
          <BookmarkCheck className="w-3.5 h-3.5 text-[#FF9A9A]" />
          <span>Notes Jar ({allNotes.length})</span>
          {discoveredNoteIds.length > 0 && (
            <span className="w-2 h-2 rounded-full bg-emerald-500 absolute -top-0.5 -right-0.5 animate-ping" />
          )}
        </button>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* Floating Discovery Icon Component on Radio Player Frame       */}
      {/* ------------------------------------------------------------- */}
      <AnimatePresence>
        {activeFloatingNote && (
          <motion.div
            initial={{ scale: 0, opacity: 0, y: 15 }}
            animate={{
              scale: [0.9, 1.1, 1],
              opacity: 1,
              y: [0, -6, 0],
            }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{
              y: { repeat: Infinity, duration: 3, ease: 'easeInOut' },
              scale: { duration: 0.5 },
            }}
            className="w-full my-2 flex justify-center z-20"
          >
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleOpenFloatingNote(activeFloatingNote)}
              className="group relative px-4 py-2.5 rounded-full bg-gradient-to-r from-amber-50 via-rose-50 to-pink-100 border-2 border-[#FF9A9A] shadow-md hover:shadow-lg flex items-center gap-2.5 cursor-pointer backdrop-blur-md overflow-hidden"
            >
              {/* Pulsating shimmer background aura */}
              <span className="absolute inset-0 bg-gradient-to-r from-yellow-200/40 via-pink-200/40 to-purple-200/40 opacity-70 group-hover:opacity-100 transition-opacity animate-pulse" />

              <div className="relative w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-2xs border border-[#FFD6E7] shrink-0">
                {renderIconBadge(activeFloatingNote.iconStyle, 'md')}
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500" />
                </span>
              </div>

              <div className="relative text-left">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-[#6D2E46] flex items-center gap-1">
                    Secret Note Floating Nearby! ✨
                  </span>
                </div>
                <p className="text-[10px] text-[#8B7368] font-medium truncate max-w-[200px]">
                  {activeFloatingNote.hint || `Hidden by ${activeFloatingNote.authorName} on ${currentStation.name}`}
                </p>
              </div>

              <span className="relative bg-[#FF9A9A] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-2xs group-hover:bg-[#FF8282] transition-colors shrink-0">
                Discover 💌
              </span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------------------------------------------- */}
      {/* DISCOVERED SECRET NOTE MODAL                                   */}
      {/* ------------------------------------------------------------- */}
      <AnimatePresence>
        {selectedDiscoveredNote && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSelectedDiscoveredNote(null)}
          >
            <motion.div
              initial={{ scale: 0.85, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.85, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#FFF8EE] rounded-3xl p-6 border-2 border-[#FFD6E7] shadow-2xl relative space-y-4 overflow-hidden"
            >
              {/* Decorative Wax Seal & Radio Wave Motif */}
              <div className="absolute -top-10 -right-10 w-32 h-32 bg-[#FFD6E7]/40 rounded-full blur-2xl pointer-events-none" />

              {/* Close Button */}
              <button
                onClick={() => setSelectedDiscoveredNote(null)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 p-1.5 rounded-full hover:bg-white/80 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Header */}
              <div className="flex items-center gap-3 border-b border-[#FFD6E7] pb-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FF9A9A] to-[#FF8282] text-white flex items-center justify-center shadow-md">
                  {renderIconBadge(selectedDiscoveredNote.iconStyle, 'lg')}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] bg-[#FF9A9A] text-white font-bold px-2 py-0.5 rounded-full">
                      Secret Station Note Discovered! 💌
                    </span>
                    <span className="text-[10px] text-[#8B7368] font-mono font-bold">
                      {selectedDiscoveredNote.stationFrequency || currentStation.frequency} FM
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#6D2E46] mt-0.5">
                    {selectedDiscoveredNote.stationName || currentStation.name}
                  </h3>
                </div>
              </div>

              {/* Vintage Note Card Content */}
              <div className="p-4 rounded-2xl bg-white/90 border border-[#FFD6E7] shadow-inner space-y-3 relative">
                <div className="flex justify-between items-center text-[10px] text-[#8B7368]">
                  <span className="font-bold flex items-center gap-1">
                    <MessageCircle className="w-3 h-3 text-[#FF9A9A]" />
                    Left by: <span className="text-[#6D2E46]">{selectedDiscoveredNote.authorName}</span>
                  </span>
                  <span>{new Date(selectedDiscoveredNote.createdAt).toLocaleDateString()}</span>
                </div>

                <div className="font-serif-love text-sm text-[#4A3E3D] leading-relaxed italic bg-[#FFFDF9] p-3 rounded-xl border border-amber-100">
                  "{selectedDiscoveredNote.message}"
                </div>

                {selectedDiscoveredNote.hint && (
                  <div className="text-[11px] text-[#8B7368] bg-amber-50/80 p-2.5 rounded-xl border border-amber-200/60 flex items-start gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                    <span><strong className="text-amber-800">Discovery Clue:</strong> {selectedDiscoveredNote.hint}</span>
                  </div>
                )}
              </div>

              {/* Actions: Send Love / Like */}
              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => handleLikeNote(selectedDiscoveredNote.id)}
                  className="py-2 px-4 rounded-2xl bg-[#FFD6E7] hover:bg-[#FFC0D9] text-[#9C3D5A] text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-transform active:scale-95 cursor-pointer"
                >
                  <Heart className="w-4 h-4 fill-current text-rose-500 animate-pulse" />
                  <span>Send Love Back ({selectedDiscoveredNote.likesCount || 0})</span>
                </button>

                <button
                  onClick={() => {
                    setSelectedDiscoveredNote(null);
                    setIsCreateModalOpen(true);
                  }}
                  className="py-2 px-4 rounded-2xl bg-[#FF9A9A] hover:bg-[#FF8282] text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-transform active:scale-95 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Hide Note Reply</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------------------------------------------- */}
      {/* HIDE SECRET NOTE MODAL FORM                                   */}
      {/* ------------------------------------------------------------- */}
      <AnimatePresence>
        {isCreateModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setIsCreateModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#FFF8EE] rounded-3xl p-6 border-2 border-[#FFD6E7] shadow-2xl relative space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 p-1 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2.5 pb-2 border-b border-[#FFD6E7]">
                <div className="w-10 h-10 rounded-2xl bg-[#FF9A9A] text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#6D2E46]">Hide a Digital Secret Note 💌</h3>
                  <p className="text-[11px] text-[#8B7368]">
                    Listeners tuned to this station will randomly discover your note!
                  </p>
                </div>
              </div>

              {submitSuccessMsg ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2 animate-fade-in">
                  <div className="text-3xl">🎉 💌</div>
                  <p className="text-xs font-bold text-emerald-800">{submitSuccessMsg}</p>
                </div>
              ) : (
                <form onSubmit={handleCreateNoteSubmit} className="space-y-3">
                  {/* Select Target Station */}
                  <div>
                    <label className="block text-xs font-bold text-[#6D2E46] mb-1">Target Station</label>
                    <select
                      value={targetStationId}
                      onChange={(e) => setTargetStationId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs font-bold text-[#5A4A42] focus:outline-none focus:ring-2 focus:ring-[#FF9A9A]"
                    >
                      <option value="all">🌟 All Stations (Global Airwaves)</option>
                      {stations.map((st) => (
                        <option key={st.id} value={st.id}>
                          📻 {st.name} ({st.frequency} FM)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Icon Style Selection */}
                  <div>
                    <label className="block text-xs font-bold text-[#6D2E46] mb-1">Choose Discovery Icon</label>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {[
                        { id: 'envelope', label: 'Letter 💌' },
                        { id: 'heart', label: 'Heart 💖' },
                        { id: 'key', label: 'Key 🔑' },
                        { id: 'clover', label: 'Clover 🍀' },
                        { id: 'star', label: 'Star ⭐' },
                        { id: 'sparkle', label: 'Sparkle ✨' },
                        { id: 'frog', label: 'Frog 🐸' },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setIconStyle(item.id as HiddenStationNote['iconStyle'])}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer border ${
                            iconStyle === item.id
                              ? 'bg-[#FF9A9A] text-white border-white shadow-xs'
                              : 'bg-white text-[#5A4A42] border-[#FFD6E7] hover:bg-[#FFF5E4]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Author Name */}
                  <div>
                    <label className="block text-xs font-bold text-[#6D2E46] mb-1">Your Name / Alias</label>
                    <input
                      type="text"
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      placeholder="e.g. Secret Admirer, Anurag, Mendhak"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs text-[#5A4A42] placeholder:text-[#B09A90] focus:outline-none"
                    />
                  </div>

                  {/* Note Message */}
                  <div>
                    <label className="block text-xs font-bold text-[#6D2E46] mb-1">Secret Note Message *</label>
                    <textarea
                      required
                      rows={3}
                      value={noteMessage}
                      onChange={(e) => setNoteMessage(e.target.value)}
                      placeholder="Write a sweet, funny, or romantic note for whoever discovers this on the radio..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs text-[#5A4A42] placeholder:text-[#B09A90] focus:outline-none focus:ring-2 focus:ring-[#FF9A9A]"
                    />
                  </div>

                  {/* Optional Hint */}
                  <div>
                    <label className="block text-xs font-bold text-[#6D2E46] mb-1">Optional Playful Clue / Hint</label>
                    <input
                      type="text"
                      value={noteHint}
                      onChange={(e) => setNoteHint(e.target.value)}
                      placeholder="e.g. Look for warmth near the midnight frequency..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#FFD6E7] text-xs text-[#5A4A42] placeholder:text-[#B09A90] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || !noteMessage.trim()}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF9A9A] to-[#FF8282] hover:opacity-95 text-white font-bold text-xs shadow-md flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>{isSubmitting ? 'Hiding Secret Note...' : 'Hide Note on Radio Airwaves 💌'}</span>
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------------------------------------------- */}
      {/* NOTES COLLECTION JAR MODAL                                    */}
      {/* ------------------------------------------------------------- */}
      <AnimatePresence>
        {isCollectionOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setIsCollectionOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-[#FFF8EE] rounded-3xl p-6 border-2 border-[#FFD6E7] shadow-2xl relative space-y-4 max-h-[85vh] overflow-y-auto"
            >
              <button
                onClick={() => setIsCollectionOpen(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 p-1 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center justify-between pb-2 border-b border-[#FFD6E7]">
                <div className="flex items-center gap-2">
                  <BookmarkCheck className="w-5 h-5 text-[#FF9A9A]" />
                  <div>
                    <h3 className="text-base font-bold text-[#6D2E46]">Secret Notes Memory Jar 📻</h3>
                    <p className="text-[11px] text-[#8B7368]">
                      {allNotes.length} total secret notes hidden across stations
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setIsCollectionOpen(false);
                    setIsCreateModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#FF9A9A] text-white text-xs font-bold flex items-center gap-1 cursor-pointer hover:bg-[#FF8282]"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Hide Note</span>
                </button>
              </div>

              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {allNotes.length === 0 ? (
                  <div className="p-8 text-center space-y-2 bg-white/60 rounded-2xl border border-[#FFD6E7]">
                    <div className="text-3xl">💌</div>
                    <p className="text-xs font-bold text-[#6D2E46]">No hidden notes yet!</p>
                    <p className="text-[11px] text-[#8B7368]">
                      Be the first to leave a digital secret note on a radio station!
                    </p>
                  </div>
                ) : (
                  allNotes.map((note) => {
                    const isDiscovered = discoveredNoteIds.includes(note.id);
                    return (
                      <div
                        key={note.id}
                        onClick={() => handleOpenFloatingNote(note)}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                          isDiscovered
                            ? 'bg-white/90 border-[#FFD6E7] hover:border-[#FF9A9A] shadow-2xs'
                            : 'bg-amber-50/80 border-amber-200 hover:bg-amber-100/80'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-[#FFF5E4] border border-[#FFD6E7] flex items-center justify-center shrink-0 mt-0.5">
                            {renderIconBadge(note.iconStyle, 'sm')}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-[#6D2E46]">{note.authorName}</span>
                              <span className="text-[10px] bg-[#FFD6E7] text-[#6D2E46] px-2 py-0.2 rounded-full font-bold">
                                {note.stationFrequency || 98.5} FM
                              </span>
                            </div>
                            <p className="text-xs text-[#5A4A42] italic mt-1 font-serif-love line-clamp-2">
                              "{note.message}"
                            </p>
                            {note.hint && (
                              <p className="text-[10px] text-amber-700 mt-0.5 font-sans">
                                Clue: {note.hint}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLikeNote(note.id);
                            }}
                            className="flex items-center gap-1 text-[11px] text-rose-500 font-bold bg-rose-50 px-2 py-1 rounded-full border border-rose-200 hover:bg-rose-100 transition-colors"
                          >
                            <Heart className="w-3 h-3 fill-rose-400" />
                            <span>{note.likesCount || 0}</span>
                          </button>

                          <span className="text-[9px] text-gray-400">
                            {new Date(note.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
