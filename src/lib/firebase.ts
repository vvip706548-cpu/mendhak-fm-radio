import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  onSnapshot,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  Firestore,
} from 'firebase/firestore';
import {
  getAuth,
  signInAnonymously,
  Auth,
} from 'firebase/auth';
import {
  getStorage,
  ref,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  FirebaseStorage,
} from 'firebase/storage';
import firebaseConfigJson from '../../firebase-applet-config.json';
import { saveAudioBlob } from '../utils/audioStorage';
import { extractMetadataFromAudioFile } from '../utils/id3Extractor';
import {
  Track,
  RadioStation,
  EmotionalMessageItem,
  RJVoiceClips,
  RadioConfig,
  AppearanceConfig,
  GiftSettings,
  SongRequest,
  HiddenStationNote,
} from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): FirestoreErrorInfo {
  const message = error instanceof Error ? error.message : String(error);
  const isOfflineError =
    message.includes('offline') ||
    message.includes('Could not reach Cloud Firestore backend') ||
    message.includes('unavailable');

  const errInfo: FirestoreErrorInfo = {
    error: message,
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo: auth?.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };

  if (isOfflineError) {
    console.info('Firestore offline/fallback mode active:', message);
  } else {
    console.warn('Firestore Operation Notice:', JSON.stringify(errInfo));
  }
  return errInfo;
}

let app: FirebaseApp;
let db: Firestore;
let auth: Auth;
let storage: FirebaseStorage;

try {
  if (!getApps().length) {
    app = initializeApp(firebaseConfigJson);
  } else {
    app = getApp();
  }
  db = getFirestore(app, firebaseConfigJson.firestoreDatabaseId || undefined);
  auth = getAuth(app);
  storage = getStorage(app);
} catch (error) {
  console.warn('Firebase initialization warning:', error);
}

// Connection test helper (non-blocking)
async function testConnection() {
  if (!db) return;
  try {
    // Non-blocking cached doc check instead of forced server fetch
    await getDoc(doc(db, 'test', 'connection'));
  } catch (error) {
    // Graceful offline fallback silent notice
  }
}
testConnection();

export { app, db, auth, storage };

// Firebase Authentication helper
export async function authenticateAdmin(): Promise<boolean> {
  try {
    if (auth && !auth.currentUser) {
      console.log('[Firebase Auth] Authenticating session with anonymous sign-in...');
      const userCred = await signInAnonymously(auth);
      console.log('[Firebase Auth] Session authenticated successfully. User UID:', userCred.user.uid);
    } else if (auth?.currentUser) {
      console.log('[Firebase Auth] Active user session found. UID:', auth.currentUser.uid);
    }
    return true;
  } catch (err) {
    console.warn('[Firebase Auth] Session auth note:', err);
    return true;
  }
}

// Helper for reading file with progress and storing in IndexedDB or Data URL
function saveWithFileReaderProgress(
  file: File | Blob,
  onProgress?: (progress: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.round((event.loaded / event.total) * 90);
        if (onProgress) onProgress(pct);
      }
    };

    reader.onerror = () => {
      reject(new Error('Failed to read MP3 audio file.'));
    };

    reader.onload = async () => {
      try {
        if (onProgress) onProgress(95);
        const name = (file as File).name || `audio_${Date.now()}`;
        const id = `mp3_${Date.now()}_${name}`;
        await saveAudioBlob(id, file).catch(() => {});
        if (onProgress) onProgress(100);
        resolve(reader.result as string);
      } catch (err) {
        if (onProgress) onProgress(100);
        resolve(reader.result as string);
      }
    };

    reader.readAsDataURL(file);
  });
}

// Upload audio/image to Firebase Storage with real progress tracking and complete state logging
export function uploadRadioAssetWithProgress(
  file: File | Blob,
  folder: 'song' | 'intro' | 'messages' | 'endings' | 'artwork',
  onProgress?: (progress: number) => void,
  fileName?: string
): Promise<string> {
  const name = fileName || `${Date.now()}_${(file as File).name || 'asset'}`;

  return new Promise(async (resolve, reject) => {
    try {
      if (onProgress) onProgress(1);
      await authenticateAdmin();

      const storageBucket = (firebaseConfigJson as { storageBucket?: string }).storageBucket || 'kingly-precinct-2t8c4.firebasestorage.app';

      if (storage) {
        const storageRef = ref(storage, `radio/${folder}/${name}`);
        console.log(`[Firebase Storage] upload start: radio/${folder}/${name} (Bucket: ${storageBucket})`);

        const uploadTask = uploadBytesResumable(storageRef, file);
        let isPaused = false;

        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const bytesTransferred = snapshot.bytesTransferred;
            const totalBytes = snapshot.totalBytes;
            const pct = totalBytes > 0 ? Math.round((bytesTransferred / totalBytes) * 100) : 0;

            console.log(`[Firebase Storage] progress: ${pct}% (${bytesTransferred}/${totalBytes} bytes), state: ${snapshot.state}`);

            if (snapshot.state === 'paused') {
              if (!isPaused) {
                console.log(`[Firebase Storage] pause: radio/${folder}/${name}`);
                isPaused = true;
              }
            } else if (snapshot.state === 'running') {
              if (isPaused) {
                console.log(`[Firebase Storage] resume: radio/${folder}/${name}`);
                isPaused = false;
              }
            }

            if (onProgress) onProgress(pct);
          },
          (error) => {
            console.error(`[Firebase Storage] error: ${error.code} - ${error.message}`, error);
            reject(new Error(`Firebase Storage Error [${error.code || 'UNKNOWN'}]: ${error.message}`));
          },
          async () => {
            console.log(`[Firebase Storage] success: radio/${folder}/${name}`);
            try {
              const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
              console.log(`[Firebase Storage] getDownloadURL success: ${downloadUrl}`);
              if (onProgress) onProgress(100);
              resolve(downloadUrl);
            } catch (e: any) {
              console.error(`[Firebase Storage] getDownloadURL error:`, e);
              reject(new Error(`Failed to retrieve download URL: ${e?.message || e}`));
            }
          }
        );
        return;
      }

      // Fallback if storage not available
      console.warn('[Firebase Storage] Storage instance missing, using local Data URL fallback');
      const base64DataUrl = await saveWithFileReaderProgress(file, onProgress);
      resolve(base64DataUrl);
    } catch (err: any) {
      console.error('[Firebase Storage] upload error:', err);
      reject(err);
    }
  });
}

// Upload audio/image to Firebase Storage or permanent project assets
export async function uploadRadioAsset(
  file: File | Blob,
  folder: 'song' | 'intro' | 'messages' | 'endings' | 'artwork',
  fileName?: string
): Promise<string> {
  return uploadRadioAssetWithProgress(file, folder, undefined, fileName);
}

// Publish Broadcast to Firestore
export async function publishBroadcastToFirestore(data: {
  stations: RadioStation[];
  messages?: EmotionalMessageItem[];
  rjVoices?: RJVoiceClips;
  radioConfig?: RadioConfig;
  appearanceConfig?: AppearanceConfig;
  giftSettings?: GiftSettings;
}): Promise<boolean> {
  // 1. Save playlist metadata JSON permanently to public/assets/playlist.json
  try {
    await fetch('/api/save-playlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stations: data.stations,
        radioConfig: data.radioConfig,
        giftSettings: data.giftSettings,
      }),
    });
  } catch (jsonErr) {
    console.warn('[Publish Broadcast] /api/save-playlist notice:', jsonErr);
  }

  // 2. Always persist locally
  try {
    localStorage.setItem('mendhak_fm_stations', JSON.stringify(data.stations));
    if (data.radioConfig) localStorage.setItem('mendhak_fm_config', JSON.stringify(data.radioConfig));
    if (data.giftSettings) localStorage.setItem('mendhak_fm_settings', JSON.stringify(data.giftSettings));
    if (data.messages) localStorage.setItem('mendhak_fm_messages', JSON.stringify(data.messages));
    if (data.rjVoices) localStorage.setItem('mendhak_fm_rj_voices', JSON.stringify(data.rjVoices));
    if (data.appearanceConfig) localStorage.setItem('mendhak_fm_appearance', JSON.stringify(data.appearanceConfig));
  } catch {
    // ignore
  }

  try {
    if (!db) return true;

    const publishedAt = new Date().toISOString();
    const mainStation = data.stations?.[0];

    // 1. Update radio_settings if config is provided
    if (data.radioConfig) {
      await setDoc(doc(db, 'radio_settings', 'main'), {
        stationName: data.radioConfig.stationName || 'Mendhak FM',
        subtitle: data.radioConfig.subtitle || '',
        welcomeSentences: data.radioConfig.welcomeSentences || [],
        endingMessage: data.radioConfig.endingMessage || '',
        onAirText: data.radioConfig.onAirText || 'LIVE ON AIR',
        frequency: mainStation ? mainStation.frequency.toString() : '98.5',
        updatedAt: publishedAt,
      });
    }

    // 2. Update broadcast doc
    const currentDocRef = doc(db, 'broadcast', 'current');
    const existingSnap = await getDoc(currentDocRef);
    const existingData = existingSnap.exists() ? existingSnap.data() : {};

    await setDoc(currentDocRef, {
      ...existingData,
      stations: data.stations,
      ...(data.messages ? { messages: data.messages } : {}),
      ...(data.rjVoices ? { rjVoices: data.rjVoices } : {}),
      ...(data.radioConfig ? { radioConfig: data.radioConfig } : {}),
      ...(data.appearanceConfig ? { appearanceConfig: data.appearanceConfig } : {}),
      ...(data.giftSettings ? { giftSettings: data.giftSettings } : {}),
      publishedAt,
    });

    // 3. Save songs collection documents in Firestore
    if (mainStation && mainStation.playlist) {
      for (let i = 0; i < mainStation.playlist.length; i++) {
        const song = mainStation.playlist[i];
        const audioUrl = song.audioUrl || '';
        const coverUrl = song.coverArtUrl || '/assets/covers/frog-couple.png';
        await setDoc(doc(db, 'songs', song.id || `song_${i}_${Date.now()}`), {
          title: song.title || 'Untitled Song',
          artist: song.artist || 'Mendhak FM',
          audioURL: audioUrl,
          audioUrl: audioUrl,
          storageUrl: audioUrl,
          coverImage: coverUrl,
          coverArtUrl: coverUrl,
          coverUrl: coverUrl,
          duration: song.duration || '3:30',
          fileSize: song.fileSize || '3.50 MB',
          position: i + 1,
          isPublished: true,
          createdAt: publishedAt,
          updatedAt: publishedAt,
        });
      }
    }

    // 4. Save messages collection documents
    if (data.messages) {
      for (let i = 0; i < data.messages.length; i++) {
        const msg = data.messages[i];
        await setDoc(doc(db, 'messages', msg.id || `msg-${i}`), {
          title: msg.title || 'Message',
          text: msg.quote,
          subtext: msg.subtext || '',
          position: msg.triggerAfterSongIndex,
          animation: 'fade-in-up',
          isPublished: true,
        });
      }
    }

    // 5. Save full active snapshot into playlist collection for quick streaming
    await setDoc(doc(db, 'playlist', 'current'), {
      stations: data.stations,
      messages: data.messages,
      rjVoices: data.rjVoices,
      radioConfig: data.radioConfig,
      appearanceConfig: data.appearanceConfig || null,
      giftSettings: data.giftSettings || null,
      publishedAt: publishedAt,
    });

    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'playlist/current');
    return false;
  }
}

// Subscribe to Live Published Broadcast for Listeners
export function subscribeToLiveBroadcast(
  onUpdate: (data: {
    stations: RadioStation[];
    messages: EmotionalMessageItem[];
    rjVoices: RJVoiceClips;
    radioConfig: RadioConfig;
    appearanceConfig?: AppearanceConfig;
    giftSettings?: GiftSettings;
  }) => void
) {
  if (!db) return () => {};

  return onSnapshot(
    doc(db, 'playlist', 'current'),
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data && data.stations) {
          onUpdate({
            stations: data.stations,
            messages: data.messages || [],
            rjVoices: data.rjVoices || { betweenSongClips: [] },
            radioConfig: data.radioConfig,
            appearanceConfig: data.appearanceConfig,
            giftSettings: data.giftSettings,
          });
        }
      }
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'playlist/current');
    }
  );
}

// Submit a new listener Song Request to Firestore
export async function submitSongRequest(data: {
  title: string;
  artist: string;
  listenerName?: string;
  dedication?: string;
}): Promise<boolean> {
  const title = data.title.trim();
  const artist = data.artist.trim();
  const listenerName = data.listenerName?.trim() || '';
  const dedication = data.dedication?.trim() || '';
  const createdAt = new Date().toISOString();

  if (!db) {
    try {
      const local: SongRequest[] = JSON.parse(localStorage.getItem('mendhak_song_requests') || '[]');
      const newReq: SongRequest = {
        id: `req-${Date.now()}`,
        title,
        artist,
        listenerName,
        dedication,
        status: 'pending',
        createdAt,
      };
      local.unshift(newReq);
      localStorage.setItem('mendhak_song_requests', JSON.stringify(local));
    } catch {
      // ignore
    }
    return true;
  }

  try {
    const newDocRef = doc(collection(db, 'requests'));
    await setDoc(newDocRef, {
      title,
      artist,
      listenerName,
      dedication,
      status: 'pending',
      createdAt,
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'requests');
    // Save to local storage as fallback
    try {
      const local: SongRequest[] = JSON.parse(localStorage.getItem('mendhak_song_requests') || '[]');
      const newReq: SongRequest = {
        id: `req-${Date.now()}`,
        title,
        artist,
        listenerName,
        dedication,
        status: 'pending',
        createdAt,
      };
      local.unshift(newReq);
      localStorage.setItem('mendhak_song_requests', JSON.stringify(local));
    } catch {
      // ignore
    }
    return true;
  }
}

// Subscribe to real-time Song Requests for Admin
export function subscribeToSongRequests(
  onUpdate: (requests: SongRequest[]) => void
): () => void {
  if (!db) {
    const local: SongRequest[] = JSON.parse(localStorage.getItem('mendhak_song_requests') || '[]');
    onUpdate(local);
    return () => {};
  }

  try {
    const reqQuery = query(collection(db, 'requests'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      reqQuery,
      (snapshot) => {
        const items: SongRequest[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          items.push({
            id: docSnap.id,
            title: d.title || '',
            artist: d.artist || '',
            listenerName: d.listenerName || '',
            dedication: d.dedication || '',
            status: d.status || 'pending',
            createdAt: d.createdAt || '',
          });
        });
        onUpdate(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'requests');
        const local: SongRequest[] = JSON.parse(localStorage.getItem('mendhak_song_requests') || '[]');
        onUpdate(local);
      }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'requests');
    const local: SongRequest[] = JSON.parse(localStorage.getItem('mendhak_song_requests') || '[]');
    onUpdate(local);
    return () => {};
  }
}

// Update Song Request Status (pending | approved | played | rejected)
export async function updateSongRequestStatus(
  requestId: string,
  status: SongRequest['status']
): Promise<boolean> {
  try {
    if (db && requestId && !requestId.startsWith('req-')) {
      await updateDoc(doc(db, 'requests', requestId), { status });
    }
    const local: SongRequest[] = JSON.parse(localStorage.getItem('mendhak_song_requests') || '[]');
    const updated = local.map((r) => (r.id === requestId ? { ...r, status } : r));
    localStorage.setItem('mendhak_song_requests', JSON.stringify(updated));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `requests/${requestId}`);
    return false;
  }
}

// Delete Song Request
export async function deleteSongRequest(requestId: string): Promise<boolean> {
  try {
    if (db && requestId && !requestId.startsWith('req-')) {
      await deleteDoc(doc(db, 'requests', requestId));
    }
    const local: SongRequest[] = JSON.parse(localStorage.getItem('mendhak_song_requests') || '[]');
    const updated = local.filter((r) => r.id !== requestId);
    localStorage.setItem('mendhak_song_requests', JSON.stringify(updated));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `requests/${requestId}`);
    return false;
  }
}

const DEFAULT_HIDDEN_NOTES: HiddenStationNote[] = [
  {
    id: 'note-default-1',
    stationId: 'st-1',
    stationName: 'Midnight Lofi Chill',
    stationFrequency: 88.5,
    authorName: 'Mendhak 🐸',
    message: 'I left this note while listening under the starry sky. Remember, you are loved more than you know!',
    hint: 'Look near the tuning dial under the stars 🌌',
    iconStyle: 'frog',
    createdAt: new Date().toISOString(),
    likesCount: 12,
  },
  {
    id: 'note-default-2',
    stationId: 'st-2',
    stationName: 'Morning Dew Lofi',
    stationFrequency: 94.3,
    authorName: 'Secret Admirer 💕',
    message: 'A quiet morning coffee tastes better when I think of your smile. Have a beautiful day!',
    hint: 'Warm coffee vibes ☕',
    iconStyle: 'heart',
    createdAt: new Date().toISOString(),
    likesCount: 8,
  },
  {
    id: 'note-default-3',
    stationId: 'st-3',
    stationName: 'Rainy Day Lofi Beats',
    stationFrequency: 98.7,
    authorName: 'Raindrop Whisperer 🌧️',
    message: 'When it rains, look for rainbows. When it is dark, look for stars. Keep smiling!',
    hint: 'Listen closely to the gentle raindrops...',
    iconStyle: 'clover',
    createdAt: new Date().toISOString(),
    likesCount: 15,
  },
  {
    id: 'note-default-4',
    stationId: 'st-4',
    stationName: 'Golden Hour Sunset Lofi',
    stationFrequency: 101.2,
    authorName: 'Sunset Wanderer 🌅',
    message: 'You found my secret golden key! 🔑 May all your warm wishes come true tonight.',
    hint: 'Glowing in the golden sunset warmth',
    iconStyle: 'key',
    createdAt: new Date().toISOString(),
    likesCount: 20,
  },
  {
    id: 'note-default-5',
    stationId: 'st-5',
    stationName: 'Nostalgia & Romance Lofi',
    stationFrequency: 107.9,
    authorName: 'Your RJ Host 🎙️',
    message: 'Some songs were written just for us. Keep listening to our special frequency!',
    hint: 'A sweet letter hidden in the vintage airwaves 📻',
    iconStyle: 'envelope',
    createdAt: new Date().toISOString(),
    likesCount: 25,
  },
];

// Submit a new Hidden Station Note to Firestore
export async function submitHiddenNote(data: {
  stationId: string;
  stationName?: string;
  stationFrequency?: number;
  authorName: string;
  message: string;
  hint?: string;
  iconStyle?: HiddenStationNote['iconStyle'];
}): Promise<boolean> {
  const createdAt = new Date().toISOString();
  const noteData: Omit<HiddenStationNote, 'id'> = {
    stationId: data.stationId || 'all',
    stationName: data.stationName || 'Mendhak FM',
    stationFrequency: data.stationFrequency || 98.5,
    authorName: data.authorName.trim() || 'Anonymous Listener',
    message: data.message.trim(),
    hint: data.hint?.trim() || '',
    iconStyle: data.iconStyle || 'envelope',
    createdAt,
    likesCount: 0,
  };

  if (!db) {
    try {
      const local: HiddenStationNote[] = JSON.parse(
        localStorage.getItem('mendhak_hidden_notes') || JSON.stringify(DEFAULT_HIDDEN_NOTES)
      );
      const newNote: HiddenStationNote = {
        id: `note-${Date.now()}`,
        ...noteData,
      };
      local.unshift(newNote);
      localStorage.setItem('mendhak_hidden_notes', JSON.stringify(local));
    } catch {
      // ignore
    }
    return true;
  }

  try {
    const newDocRef = doc(collection(db, 'hidden_notes'));
    await setDoc(newDocRef, noteData);

    try {
      const local: HiddenStationNote[] = JSON.parse(
        localStorage.getItem('mendhak_hidden_notes') || JSON.stringify(DEFAULT_HIDDEN_NOTES)
      );
      local.unshift({ id: newDocRef.id, ...noteData });
      localStorage.setItem('mendhak_hidden_notes', JSON.stringify(local));
    } catch {}

    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'hidden_notes');
    try {
      const local: HiddenStationNote[] = JSON.parse(
        localStorage.getItem('mendhak_hidden_notes') || JSON.stringify(DEFAULT_HIDDEN_NOTES)
      );
      local.unshift({ id: `note-${Date.now()}`, ...noteData });
      localStorage.setItem('mendhak_hidden_notes', JSON.stringify(local));
    } catch {}
    return true;
  }
}

// Subscribe to real-time Hidden Station Notes
export function subscribeToHiddenNotes(
  onUpdate: (notes: HiddenStationNote[]) => void
): () => void {
  const getLocalNotes = (): HiddenStationNote[] => {
    try {
      const stored = localStorage.getItem('mendhak_hidden_notes');
      if (!stored) {
        localStorage.setItem('mendhak_hidden_notes', JSON.stringify(DEFAULT_HIDDEN_NOTES));
        return DEFAULT_HIDDEN_NOTES;
      }
      return JSON.parse(stored);
    } catch {
      return DEFAULT_HIDDEN_NOTES;
    }
  };

  if (!db) {
    onUpdate(getLocalNotes());
    return () => {};
  }

  try {
    const notesQuery = query(collection(db, 'hidden_notes'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      notesQuery,
      (snapshot) => {
        const items: HiddenStationNote[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          items.push({
            id: docSnap.id,
            stationId: d.stationId || 'all',
            stationName: d.stationName || 'Mendhak FM',
            stationFrequency: d.stationFrequency || 98.5,
            authorName: d.authorName || 'Anonymous',
            message: d.message || '',
            hint: d.hint || '',
            iconStyle: d.iconStyle || 'envelope',
            createdAt: d.createdAt || new Date().toISOString(),
            likesCount: d.likesCount || 0,
          });
        });

        if (items.length === 0) {
          onUpdate(getLocalNotes());
        } else {
          localStorage.setItem('mendhak_hidden_notes', JSON.stringify(items));
          onUpdate(items);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'hidden_notes');
        onUpdate(getLocalNotes());
      }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'hidden_notes');
    onUpdate(getLocalNotes());
    return () => {};
  }
}

// Like/Heart a Hidden Note
export async function likeHiddenNote(noteId: string): Promise<boolean> {
  try {
    if (db && noteId && !noteId.startsWith('note-default-')) {
      const noteRef = doc(db, 'hidden_notes', noteId);
      const snap = await getDoc(noteRef);
      if (snap.exists()) {
        const currentLikes = snap.data().likesCount || 0;
        await updateDoc(noteRef, { likesCount: currentLikes + 1 });
      }
    }
    const local: HiddenStationNote[] = JSON.parse(
      localStorage.getItem('mendhak_hidden_notes') || JSON.stringify(DEFAULT_HIDDEN_NOTES)
    );
    const updated = local.map((n) =>
      n.id === noteId ? { ...n, likesCount: (n.likesCount || 0) + 1 } : n
    );
    localStorage.setItem('mendhak_hidden_notes', JSON.stringify(updated));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `hidden_notes/${noteId}`);
    return false;
  }
}

// Delete a Hidden Note (Admin or Owner)
export async function deleteHiddenNote(noteId: string): Promise<boolean> {
  try {
    if (db && noteId && !noteId.startsWith('note-default-')) {
      await deleteDoc(doc(db, 'hidden_notes', noteId));
    }
    const local: HiddenStationNote[] = JSON.parse(
      localStorage.getItem('mendhak_hidden_notes') || JSON.stringify(DEFAULT_HIDDEN_NOTES)
    );
    const updated = local.filter((n) => n.id !== noteId);
    localStorage.setItem('mendhak_hidden_notes', JSON.stringify(updated));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `hidden_notes/${noteId}`);
    return false;
  }
}

export interface SongMetadataDoc {
  id?: string;
  title: string;
  artist: string;
  duration: string;
  audioUrl: string;
  storageUrl: string;
  coverArtUrl: string;
  coverUrl: string;
  coverImage?: string;
  uploadDate: string;
  createdAt: string;
  fileSize: string;
  position: number;
  isPublished: boolean;
}

// Upload a single song (audio + extracted ID3 cover image) to Firebase Storage and Firestore
export async function uploadSongToFirebaseStorageAndFirestore(
  file: File,
  positionOffset = 0,
  onProgress?: (pct: number, statusMsg: string) => void
): Promise<Track> {
  console.log(`[Upload Process] Starting upload for file: "${file.name}" (${(file.size / (1024 * 1024)).toFixed(2)} MB)`);
  if (onProgress) onProgress(1, 'Authenticating user session...');

  // Ensure active Firebase Auth session
  await authenticateAdmin();

  if (onProgress) onProgress(5, 'Extracting ID3 tags and embedded album art...');

  // 1. Extract ID3 metadata and embedded cover art
  let metadata: any = { title: '', artist: '', duration: 180, coverBlob: null };
  try {
    metadata = await extractMetadataFromAudioFile(file);
  } catch (metaErr) {
    console.warn('[Upload Process] ID3 extraction notice:', metaErr);
  }

  const title = metadata.title || file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
  const artist = metadata.artist || 'Mendhak FM';
  const durationSecs = metadata.duration || 180;
  const mins = Math.floor(durationSecs / 60);
  const secs = Math.round(durationSecs % 60);
  const formattedDuration = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  const fileSizeStr = (file.size / (1024 * 1024)).toFixed(2) + ' MB';

  const timestamp = Date.now();
  const safeAudioName = `${timestamp}_${file.name.replace(/[^a-zA-Z0-9_.-]/g, '_')}`;

  if (onProgress) onProgress(10, `Starting upload for "${title}"...`);

  let firebaseAudioUrl = '';

  // 2. Upload audio file to Firebase Storage using uploadBytesResumable
  if (storage) {
    const audioStorageRef = ref(storage, `radio/song/${safeAudioName}`);
    console.log(`[Firebase Storage] upload start: radio/song/${safeAudioName}`);

    const audioUploadTask = uploadBytesResumable(audioStorageRef, file);

    firebaseAudioUrl = await new Promise<string>((resolve, reject) => {
      let isPaused = false;

      audioUploadTask.on(
        'state_changed',
        (snapshot) => {
          const bytesTransferred = snapshot.bytesTransferred;
          const totalBytes = snapshot.totalBytes;
          const pct = totalBytes > 0 ? Math.round((bytesTransferred / totalBytes) * 100) : 0;

          // Console log required: progress
          console.log(`[Firebase Storage] progress: ${pct}% (${bytesTransferred}/${totalBytes} bytes), state: ${snapshot.state}`);

          // Console log required: pause / resume
          if (snapshot.state === 'paused') {
            if (!isPaused) {
              console.log(`[Firebase Storage] pause: radio/song/${safeAudioName}`);
              isPaused = true;
            }
          } else if (snapshot.state === 'running') {
            if (isPaused) {
              console.log(`[Firebase Storage] resume: radio/song/${safeAudioName}`);
              isPaused = false;
            }
          }

          if (totalBytes > 0 && onProgress) {
            // Smooth progress scale from 10% to 80%
            const overallPct = 10 + Math.round((bytesTransferred / totalBytes) * 70);
            onProgress(overallPct, `Uploading audio to Firebase Storage... ${overallPct}%`);
          }
        },
        (err) => {
          // Console log required: error
          console.error(`[Firebase Storage] error: ${err.code} - ${err.message}`, err);
          reject(new Error(`Firebase Storage Error [${err.code || 'UNKNOWN'}]: ${err.message}`));
        },
        async () => {
          // Console log required: success
          console.log(`[Firebase Storage] success: radio/song/${safeAudioName}`);
          try {
            if (onProgress) onProgress(82, 'Retrieving audio download URL...');
            const downloadUrl = await getDownloadURL(audioUploadTask.snapshot.ref);
            console.log(`[Firebase Storage] getDownloadURL success: ${downloadUrl}`);
            resolve(downloadUrl);
          } catch (urlErr: any) {
            console.error(`[Firebase Storage] getDownloadURL error:`, urlErr);
            reject(new Error(`Failed to retrieve download URL: ${urlErr?.message || urlErr}`));
          }
        }
      );
    });
  } else {
    throw new Error('Firebase Storage instance is not initialized.');
  }

  // 3. Upload embedded cover art to Firebase Storage if extracted
  let firebaseCoverUrl = '/assets/covers/frog-couple.png';

  if (metadata.coverBlob) {
    if (onProgress) onProgress(85, 'Uploading album artwork...');
    try {
      const coverFileName = `${timestamp}_cover.jpg`;
      const coverRef = ref(storage, `radio/artwork/${coverFileName}`);
      console.log(`[Firebase Storage] upload start: radio/artwork/${coverFileName}`);

      const coverUploadTask = uploadBytesResumable(coverRef, metadata.coverBlob);
      firebaseCoverUrl = await new Promise<string>((resolve) => {
        coverUploadTask.on(
          'state_changed',
          (snapshot) => {
            if (snapshot.totalBytes > 0) {
              const coverPct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
              console.log(`[Firebase Storage] progress (cover): ${coverPct}%`);
            }
          },
          (err) => {
            console.warn(`[Firebase Storage] cover error (${err.code}): ${err.message}`);
            resolve('/assets/covers/frog-couple.png');
          },
          async () => {
            console.log(`[Firebase Storage] success: radio/artwork/${coverFileName}`);
            try {
              const url = await getDownloadURL(coverUploadTask.snapshot.ref);
              resolve(url);
            } catch {
              resolve('/assets/covers/frog-couple.png');
            }
          }
        );
      });
    } catch (coverErr) {
      console.warn('[Firebase Storage] Cover upload exception:', coverErr);
    }
  }

  // 4. Save metadata in Firestore "songs" collection ONLY AFTER download URL is received!
  if (onProgress) onProgress(92, 'Saving song metadata to Firestore "songs" collection...');

  const songId = `song_${timestamp}_${Math.random().toString(36).substr(2, 5)}`;
  const uploadDate = new Date().toISOString();

  const songData: SongMetadataDoc = {
    id: songId,
    title,
    artist,
    duration: formattedDuration,
    audioUrl: firebaseAudioUrl,
    storageUrl: firebaseAudioUrl,
    coverArtUrl: firebaseCoverUrl,
    coverUrl: firebaseCoverUrl,
    coverImage: firebaseCoverUrl,
    uploadDate,
    createdAt: uploadDate,
    fileSize: fileSizeStr,
    position: positionOffset + 1,
    isPublished: true,
  };

  if (db) {
    try {
      await setDoc(doc(db, 'songs', songId), songData);
      console.log(`[Firestore] Saved song metadata document "${songId}" into "songs" collection.`);
    } catch (dbErr: any) {
      console.error(`[Firestore] Error saving song metadata document "${songId}":`, dbErr);
      handleFirestoreError(dbErr, OperationType.WRITE, `songs/${songId}`);
    }
  }

  if (onProgress) onProgress(100, `Song "${title}" successfully uploaded and published!`);

  const track: Track = {
    id: songId,
    title,
    artist,
    duration: formattedDuration,
    genre: 'Lo-Fi Radio',
    mood: 'Cozy & Chill',
    bpm: 80,
    baseNotes: [261.63, 329.63, 392.00],
    audioUrl: firebaseAudioUrl,
    coverArtUrl: firebaseCoverUrl,
    fileSize: fileSizeStr,
  };

  return track;
}

// Bulk upload multiple songs to Firebase Storage and Firestore
export async function bulkUploadSongsToFirebase(
  files: File[],
  startPosition = 0,
  onProgress?: (
    currentIdx: number,
    totalFiles: number,
    filePct: number,
    currentFileName: string,
    statusMsg: string
  ) => void
): Promise<{ successfulTracks: Track[]; failedFiles: { name: string; error: string }[] }> {
  const successfulTracks: Track[] = [];
  const failedFiles: { name: string; error: string }[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      if (onProgress) {
        onProgress(i, files.length, 0, file.name, `Starting ${file.name} (${i + 1}/${files.length})...`);
      }

      const track = await uploadSongToFirebaseStorageAndFirestore(
        file,
        startPosition + i,
        (filePct, msg) => {
          if (onProgress) {
            onProgress(i, files.length, filePct, file.name, msg);
          }
        }
      );

      successfulTracks.push(track);
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      console.error(`Failed to upload song "${file.name}":`, errMsg);
      failedFiles.push({ name: file.name, error: errMsg });
    }
  }

  return { successfulTracks, failedFiles };
}

// Subscribe directly to Firestore "songs" collection for live playlist synchronization
export function subscribeToFirestoreSongs(onUpdate: (songs: Track[]) => void): () => void {
  if (!db) return () => {};

  try {
    const songsQuery = query(collection(db, 'songs'), orderBy('position', 'asc'));
    return onSnapshot(
      songsQuery,
      (snapshot) => {
        const tracks: Track[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          tracks.push({
            id: docSnap.id,
            title: d.title || 'Untitled Song',
            artist: d.artist || 'Mendhak FM',
            duration: typeof d.duration === 'number' ? `${Math.floor(d.duration / 60)}:${(d.duration % 60 < 10 ? '0' : '') + (d.duration % 60)}` : d.duration || '3:30',
            genre: d.genre || 'Lo-Fi Radio',
            mood: d.mood || 'Cozy & Chill',
            bpm: d.bpm || 80,
            baseNotes: d.baseNotes || [261.63, 329.63, 392.00],
            audioUrl: d.storageUrl || d.audioUrl || d.audioURL || '',
            coverArtUrl: d.coverUrl || d.coverArtUrl || d.coverImage || '/assets/covers/frog-couple.png',
            fileSize: d.fileSize || undefined,
          });
        });
        if (tracks.length > 0) {
          onUpdate(tracks);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'songs');
      }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'songs');
    return () => {};
  }
}

// Fetch all songs directly from Firestore "songs" collection
export async function fetchSongsFromFirestore(): Promise<Track[]> {
  if (!db) return [];
  try {
    const snapshot = await getDocs(query(collection(db, 'songs'), orderBy('position', 'asc')));
    const tracks: Track[] = [];
    snapshot.forEach((docSnap) => {
      const d = docSnap.data();
      tracks.push({
        id: docSnap.id,
        title: d.title || 'Untitled Song',
        artist: d.artist || 'Mendhak FM',
        duration: typeof d.duration === 'number' ? `${Math.floor(d.duration / 60)}:${(d.duration % 60 < 10 ? '0' : '') + (d.duration % 60)}` : d.duration || '3:30',
        genre: d.genre || 'Lo-Fi Radio',
        mood: d.mood || 'Cozy & Chill',
        bpm: d.bpm || 80,
        baseNotes: d.baseNotes || [261.63, 329.63, 392.00],
        audioUrl: d.storageUrl || d.audioUrl || d.audioURL || '',
        coverArtUrl: d.coverUrl || d.coverArtUrl || d.coverImage || '/assets/covers/frog-couple.png',
        fileSize: d.fileSize || undefined,
      });
    });
    return tracks;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'songs');
    return [];
  }
}

// Delete song document from Firestore "songs" collection
export async function deleteSongFromFirestore(songId: string): Promise<boolean> {
  if (!db) return false;
  try {
    await deleteDoc(doc(db, 'songs', songId));
    console.log(`[Firestore] Deleted song document "${songId}" from "songs" collection.`);
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `songs/${songId}`);
    return false;
  }
}

