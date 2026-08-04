import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  getDocFromServer,
  collection,
  getDocs,
  onSnapshot,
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
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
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
  console.warn('Firestore Operation Notice:', JSON.stringify(errInfo));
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

// Connection test helper
async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore offline mode active:', error.message);
    }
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
        const savedKey = await saveAudioBlob(id, file);
        if (onProgress) onProgress(100);
        resolve(savedKey);
      } catch (err) {
        console.warn('IndexedDB save failed, returning Data URL:', err);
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
  messages: EmotionalMessageItem[];
  rjVoices: RJVoiceClips;
  radioConfig: RadioConfig;
  appearanceConfig?: AppearanceConfig;
  giftSettings?: GiftSettings;
}): Promise<boolean> {
  try {
    if (!db) return false;

    const publishedAt = new Date().toISOString();
    const mainStation = data.stations?.[0];

    // 1. Update radio_settings
    await setDoc(doc(db, 'radio_settings', 'main'), {
      stationName: data.radioConfig.stationName || 'Mendhak FM',
      subtitle: data.radioConfig.subtitle || '',
      welcomeSentences: data.radioConfig.welcomeSentences || [],
      endingMessage: data.radioConfig.endingMessage || '',
      onAirText: data.radioConfig.onAirText || 'LIVE ON AIR',
      frequency: mainStation ? mainStation.frequency.toString() : '98.5',
      updatedAt: publishedAt,
    });

    // 2. Update broadcast doc
    await setDoc(doc(db, 'broadcast', 'current'), {
      name: data.radioConfig.stationName || 'Love Radio Special',
      status: 'LIVE',
      publishedAt: publishedAt,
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
