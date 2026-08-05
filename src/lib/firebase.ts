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
import {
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
      await signInAnonymously(auth);
    }
    return true;
  } catch (err) {
    console.warn('Firebase Auth sign-in note:', err);
    return true; // proceed locally if offline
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
        // Store in IndexedDB for fast local cache
        await saveAudioBlob(id, file).catch(() => {});
        if (onProgress) onProgress(100);
        // Return Data URL for universal persistent playback across all deployments and clients
        resolve(reader.result as string);
      } catch (err) {
        if (onProgress) onProgress(100);
        resolve(reader.result as string);
      }
    };

    reader.readAsDataURL(file);
  });
}

// Upload audio/image to Firebase Storage or local persistent storage with real progress tracking
export function uploadRadioAssetWithProgress(
  file: File | Blob,
  folder: 'song' | 'intro' | 'messages' | 'endings' | 'artwork',
  onProgress?: (progress: number) => void,
  fileName?: string
): Promise<string> {
  const name = fileName || `${Date.now()}_${(file as File).name || 'asset'}`;
  const storagePath = `radio/${folder}/${name}`;

  return new Promise((resolve, reject) => {
    const bucket = (firebaseConfigJson as { storageBucket?: string }).storageBucket;
    if (!storage || !bucket || bucket.includes('YOUR_') || bucket.trim() === '') {
      saveWithFileReaderProgress(file, onProgress).then(resolve).catch(reject);
      return;
    }

    try {
      const storageRef = ref(storage, storagePath);
      const uploadTask = uploadBytesResumable(storageRef, file);

      const timer = setTimeout(() => {
        uploadTask.cancel();
        console.warn(`Firebase Storage upload timeout for ${storagePath}, falling back to local storage.`);
        saveWithFileReaderProgress(file, onProgress).then(resolve).catch(reject);
      }, 12000);

      uploadTask.on(
        'state_changed',
        (snapshot) => {
          if (snapshot.totalBytes > 0) {
            const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
            if (onProgress) onProgress(pct);
          }
        },
        (error) => {
          clearTimeout(timer);
          console.warn(`Firebase Storage upload error (${error.code}), falling back to local persistent storage:`, error);
          saveWithFileReaderProgress(file, onProgress).then(resolve).catch(reject);
        },
        async () => {
          clearTimeout(timer);
          try {
            const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
            if (onProgress) onProgress(100);
            resolve(downloadUrl);
          } catch (e) {
            console.warn('Error fetching download URL after upload, falling back:', e);
            saveWithFileReaderProgress(file, onProgress).then(resolve).catch(reject);
          }
        }
      );
    } catch (err) {
      console.warn('Firebase Storage uploadBytesResumable failed, falling back:', err);
      saveWithFileReaderProgress(file, onProgress).then(resolve).catch(reject);
    }
  });
}

// Upload audio/image to Firebase Storage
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
  try {
    if (!db) return false;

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

    // 3. Save songs collection documents
    if (mainStation && mainStation.playlist) {
      for (let i = 0; i < mainStation.playlist.length; i++) {
        const song = mainStation.playlist[i];
        await setDoc(doc(db, 'songs', song.id || `song-${i}`), {
          title: song.title,
          artist: song.artist,
          coverImage: '',
          audioURL: song.audioUrl || '',
          duration: song.duration,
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
