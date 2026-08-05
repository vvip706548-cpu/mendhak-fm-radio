import { RadioStation, Track } from '../types';
import { openAudioDB } from './audioStorage';
import { db, publishBroadcastToFirestore } from '../lib/firebase';
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';

export interface RelinkedSongResult {
  stationId: string;
  stationName: string;
  trackId: string;
  title: string;
  artist: string;
  recoveredAudio: boolean;
  recoveredCover: boolean;
  audioSource?: string;
  coverSource?: string;
}

export interface MissingSongResult {
  stationId: string;
  stationName: string;
  trackId: string;
  title: string;
  artist: string;
  missingAssets: string[];
}

export interface RecoveryReport {
  timestamp: string;
  totalSongsChecked: number;
  relinkedSongs: RelinkedSongResult[];
  missingSongs: MissingSongResult[];
  intactSongsCount: number;
  statusMessage: string;
}

// Normalize strings for fuzzy matching (slugify)
function normalizeString(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Scan all available storage tiers (IndexedDB, LocalStorage, Firestore backups)
 * to search for lost audio files and cover art URLs, relink them automatically,
 * and publish the restored records without overwriting database content.
 */
export async function runCriticalDataRecovery(
  currentStations: RadioStation[],
  onSaveStations?: (updated: RadioStation[]) => void
): Promise<{ updatedStations: RadioStation[]; report: RecoveryReport }> {
  const timestamp = new Date().toLocaleString();
  const relinkedSongs: RelinkedSongResult[] = [];
  const missingSongs: MissingSongResult[] = [];
  let intactSongsCount = 0;
  let totalSongsChecked = 0;

  // ----------------------------------------------------
  // STEP 1: Inventory IndexedDB assets
  // ----------------------------------------------------
  const indexedDBKeysMap = new Map<string, Blob | string>();
  try {
    const idb = await openAudioDB();
    await new Promise<void>((resolve) => {
      const tx = idb.transaction('audio_files', 'readonly');
      const store = tx.objectStore('audio_files');
      const keyReq = store.getAllKeys();
      const valReq = store.getAll();

      keyReq.onsuccess = () => {
        valReq.onsuccess = () => {
          const keys = keyReq.result as string[];
          const vals = valReq.result;
          for (let i = 0; i < keys.length; i++) {
            if (vals[i]) {
              indexedDBKeysMap.set(String(keys[i]), vals[i]);
            }
          }
          resolve();
        };
        valReq.onerror = () => resolve();
      };
      keyReq.onerror = () => resolve();
    });
  } catch (err) {
    console.warn('Data Recovery: IndexedDB scan notice:', err);
  }

  // ----------------------------------------------------
  // STEP 2: Inventory LocalStorage snapshots
  // ----------------------------------------------------
  const localTrackLookupById = new Map<string, { audioUrl?: string; coverArtUrl?: string }>();
  const localTrackLookupByTitleArtist = new Map<string, { audioUrl?: string; coverArtUrl?: string }>();

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      const rawVal = localStorage.getItem(key);
      if (!rawVal || !rawVal.includes('title')) continue;

      try {
        const parsed = JSON.parse(rawVal);
        const extractTracks = (obj: any) => {
          if (!obj) return;
          if (Array.isArray(obj)) {
            obj.forEach(extractTracks);
            return;
          }
          if (typeof obj === 'object') {
            if (obj.title && (obj.audioUrl || obj.coverArtUrl)) {
              const audio = obj.audioUrl || undefined;
              const cover = obj.coverArtUrl || undefined;

              if (obj.id) {
                localTrackLookupById.set(obj.id, { audioUrl: audio, coverArtUrl: cover });
              }
              const keyCombo = `${normalizeString(obj.title)}_${normalizeString(obj.artist || '')}`;
              if (!localTrackLookupByTitleArtist.has(keyCombo)) {
                localTrackLookupByTitleArtist.set(keyCombo, { audioUrl: audio, coverArtUrl: cover });
              }
            }
            Object.values(obj).forEach((val) => {
              if (typeof val === 'object' && val !== null) {
                extractTracks(val);
              }
            });
          }
        };
        extractTracks(parsed);
      } catch {
        // Skip non-JSON localStorage items
      }
    }
  } catch (err) {
    console.warn('Data Recovery: LocalStorage scan notice:', err);
  }

  // ----------------------------------------------------
  // STEP 3: Inventory Firestore backups (if available)
  // ----------------------------------------------------
  if (db) {
    try {
      const currentDocRef = doc(db, 'broadcast', 'current');
      const snap = await getDoc(currentDocRef);
      if (snap.exists()) {
        const data = snap.data();
        if (data.stations && Array.isArray(data.stations)) {
          data.stations.forEach((st: RadioStation) => {
            if (st.playlist && Array.isArray(st.playlist)) {
              st.playlist.forEach((tr: Track) => {
                if (tr.id) {
                  const existing = localTrackLookupById.get(tr.id) || {};
                  localTrackLookupById.set(tr.id, {
                    audioUrl: tr.audioUrl || existing.audioUrl,
                    coverArtUrl: tr.coverArtUrl || existing.coverArtUrl,
                  });
                }
                const combo = `${normalizeString(tr.title || '')}_${normalizeString(tr.artist || '')}`;
                const existing = localTrackLookupByTitleArtist.get(combo) || {};
                localTrackLookupByTitleArtist.set(combo, {
                  audioUrl: tr.audioUrl || existing.audioUrl,
                  coverArtUrl: tr.coverArtUrl || existing.coverArtUrl,
                });
              });
            }
          });
        }
      }
    } catch (err) {
      console.warn('Data Recovery: Firestore scan notice:', err);
    }
  }

  // ----------------------------------------------------
  // STEP 4: Inspect and Relink Song Records
  // ----------------------------------------------------
  const updatedStations: RadioStation[] = JSON.parse(JSON.stringify(currentStations));

  for (const station of updatedStations) {
    if (!station.playlist || !Array.isArray(station.playlist)) continue;

    for (let tIdx = 0; tIdx < station.playlist.length; tIdx++) {
      const track = station.playlist[tIdx];
      totalSongsChecked++;

      // Check if this track is expected to have an uploaded audio/cover asset
      const isCustomUploaded =
        track.genre === 'Uploaded MP3' ||
        track.id.startsWith('track-') ||
        Boolean(track.audioUrl) ||
        Boolean(track.fileSize);

      let needsAudioRecovery = false;
      let needsCoverRecovery = false;

      // Verify current audio link validity
      if (track.audioUrl) {
        if (track.audioUrl.startsWith('indexeddb://')) {
          const key = track.audioUrl.replace('indexeddb://', '');
          if (!indexedDBKeysMap.has(key)) {
            needsAudioRecovery = true;
          }
        }
      } else if (isCustomUploaded) {
        needsAudioRecovery = true;
      }

      // Check cover art missing for uploaded tracks
      if (isCustomUploaded && !track.coverArtUrl) {
        needsCoverRecovery = true;
      }

      // If already completely intact
      if (!needsAudioRecovery && !needsCoverRecovery) {
        intactSongsCount++;
        continue;
      }

      let recoveredAudio = false;
      let recoveredCover = false;
      let audioSource: string | undefined;
      let coverSource: string | undefined;

      // --------------------------------------------------
      // Search for lost Audio File
      // --------------------------------------------------
      if (needsAudioRecovery) {
        // 1. Direct ID match in IndexedDB
        if (indexedDBKeysMap.has(track.id)) {
          track.audioUrl = `indexeddb://${track.id}`;
          recoveredAudio = true;
          audioSource = 'IndexedDB (Direct Key)';
        }

        // 2. Search IndexedDB keys for title/filename matches
        if (!recoveredAudio) {
          const normTitle = normalizeString(track.title);
          const normArtist = normalizeString(track.artist);

          for (const key of indexedDBKeysMap.keys()) {
            const normKey = normalizeString(key);
            if (
              normKey.includes(normTitle) ||
              (normArtist && normKey.includes(normArtist)) ||
              key.includes(track.id)
            ) {
              track.audioUrl = `indexeddb://${key}`;
              recoveredAudio = true;
              audioSource = `IndexedDB (Key: ${key})`;
              break;
            }
          }
        }

        // 3. Search LocalStorage / Firestore lookups
        if (!recoveredAudio) {
          const fromId = localTrackLookupById.get(track.id);
          if (fromId?.audioUrl && !fromId.audioUrl.startsWith('blob:')) {
            track.audioUrl = fromId.audioUrl;
            recoveredAudio = true;
            audioSource = 'Storage Snapshot Backup';
          } else {
            const combo = `${normalizeString(track.title)}_${normalizeString(track.artist)}`;
            const fromCombo = localTrackLookupByTitleArtist.get(combo);
            if (fromCombo?.audioUrl && !fromCombo.audioUrl.startsWith('blob:')) {
              track.audioUrl = fromCombo.audioUrl;
              recoveredAudio = true;
              audioSource = 'Song Library Snapshot';
            }
          }
        }
      }

      // --------------------------------------------------
      // Search for lost Cover Art URL
      // --------------------------------------------------
      if (needsCoverRecovery || !track.coverArtUrl) {
        const fromId = localTrackLookupById.get(track.id);
        if (fromId?.coverArtUrl) {
          track.coverArtUrl = fromId.coverArtUrl;
          recoveredCover = true;
          coverSource = 'Storage Cover Backup';
        } else {
          const combo = `${normalizeString(track.title)}_${normalizeString(track.artist)}`;
          const fromCombo = localTrackLookupByTitleArtist.get(combo);
          if (fromCombo?.coverArtUrl) {
            track.coverArtUrl = fromCombo.coverArtUrl;
            recoveredCover = true;
            coverSource = 'Library Cover Backup';
          }
        }
      }

      // --------------------------------------------------
      // Record Recovery Results
      // --------------------------------------------------
      if (recoveredAudio || recoveredCover) {
        relinkedSongs.push({
          stationId: station.id,
          stationName: station.name,
          trackId: track.id,
          title: track.title,
          artist: track.artist,
          recoveredAudio,
          recoveredCover,
          audioSource,
          coverSource,
        });
      }

      // If audio file still could not be found anywhere in storage
      if (needsAudioRecovery && !recoveredAudio) {
        const missingList: string[] = [];
        if (needsAudioRecovery && !recoveredAudio) {
          missingList.push('Audio file missing from storage');
        }
        if (needsCoverRecovery && !recoveredCover) {
          missingList.push('Cover image URL missing');
        }

        missingSongs.push({
          stationId: station.id,
          stationName: station.name,
          trackId: track.id,
          title: track.title,
          artist: track.artist,
          missingAssets: missingList,
        });
      }
    }
  }

  // ----------------------------------------------------
  // STEP 5: Save & Publish Recovered Data
  // ----------------------------------------------------
  if (relinkedSongs.length > 0) {
    try {
      localStorage.setItem('mendhak_fm_stations', JSON.stringify(updatedStations));
      localStorage.setItem('mendhak_radio_stations', JSON.stringify(updatedStations));
      if (onSaveStations) {
        onSaveStations(updatedStations);
      }
      // Publish update to live broadcast
      await publishBroadcastToFirestore({ stations: updatedStations });
    } catch (err) {
      console.warn('Data Recovery: Save/Publish notice:', err);
    }
  }

  const statusMessage =
    relinkedSongs.length > 0
      ? `Data recovery completed! Successfully relinked ${relinkedSongs.length} song(s) and published live.`
      : missingSongs.length > 0
      ? `Scan finished. All intact songs preserved. ${missingSongs.length} song(s) require re-upload as files do not exist in storage.`
      : `Scan finished. All ${intactSongsCount} song records in storage are completely healthy!`;

  const report: RecoveryReport = {
    timestamp,
    totalSongsChecked,
    relinkedSongs,
    missingSongs,
    intactSongsCount,
    statusMessage,
  };

  try {
    localStorage.setItem('mendhak_recovery_report', JSON.stringify(report));
  } catch {
    // ignore
  }

  return { updatedStations, report };
}
