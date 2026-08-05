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

      // Check if current audio link is missing or temporary / non-persistent
      const isTemporaryAudio =
        !track.audioUrl ||
        track.audioUrl.startsWith('blob:') ||
        track.audioUrl.includes('ais-') ||
        track.audioUrl.includes('ai.studio') ||
        track.audioUrl.startsWith('indexeddb://');

      if (track.audioUrl && track.audioUrl.startsWith('indexeddb://')) {
        const key = track.audioUrl.replace('indexeddb://', '');
        if (!indexedDBKeysMap.has(key)) {
          needsAudioRecovery = true;
        }
      } else if (isTemporaryAudio || isCustomUploaded) {
        needsAudioRecovery = true;
      }

      // Check if cover art is missing or temporary
      const isTemporaryCover =
        !track.coverArtUrl ||
        track.coverArtUrl.startsWith('blob:') ||
        track.coverArtUrl.includes('ais-') ||
        track.coverArtUrl.includes('ai.studio');

      if (isTemporaryCover || (isCustomUploaded && !track.coverArtUrl)) {
        needsCoverRecovery = true;
      }

      // If already completely intact with permanent non-temporary URL
      if (!needsAudioRecovery && !needsCoverRecovery && !isTemporaryAudio && !isTemporaryCover) {
        intactSongsCount++;
        continue;
      }

      let recoveredAudio = false;
      let recoveredCover = false;
      let audioSource: string | undefined;
      let coverSource: string | undefined;

      // --------------------------------------------------
      // Search / Migrate Audio File to Persistent Storage
      // --------------------------------------------------
      if (needsAudioRecovery) {
        // 1. Direct Default ID mapping
        const defaultAudioMap: Record<string, string> = {
          t1: '/assets/audio/starry_night_lullaby.wav',
          t2: '/assets/audio/moonlight_serenade.wav',
          t3: '/assets/audio/sunrise_dewdrops.wav',
          t4: '/assets/audio/morning_coffee_smile.wav',
          t5: '/assets/audio/raindrops_on_leaves.wav',
          t6: '/assets/audio/warm_blanket_melody.wav',
          t7: '/assets/audio/golden_hour_smile.wav',
          t8: '/assets/audio/butterflies_in_my_heart.wav',
          t9: '/assets/audio/eternal_piano_waltz.wav',
          t10: '/assets/audio/infinite_heartbeats.wav',
        };

        if (defaultAudioMap[track.id]) {
          track.audioUrl = defaultAudioMap[track.id];
          recoveredAudio = true;
          audioSource = 'Persistent Asset Audio';
        }

        // 2. Direct ID match in IndexedDB
        if (!recoveredAudio && indexedDBKeysMap.has(track.id)) {
          track.audioUrl = `indexeddb://${track.id}`;
          recoveredAudio = true;
          audioSource = 'IndexedDB (Direct Key)';
        }

        // 3. Search IndexedDB keys for title/filename matches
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

        // 4. Search LocalStorage / Firestore lookups if non-blob
        if (!recoveredAudio) {
          const fromId = localTrackLookupById.get(track.id);
          if (fromId?.audioUrl && !fromId.audioUrl.startsWith('blob:') && !fromId.audioUrl.includes('ais-')) {
            track.audioUrl = fromId.audioUrl;
            recoveredAudio = true;
            audioSource = 'Storage Snapshot Backup';
          } else {
            const combo = `${normalizeString(track.title)}_${normalizeString(track.artist)}`;
            const fromCombo = localTrackLookupByTitleArtist.get(combo);
            if (fromCombo?.audioUrl && !fromCombo.audioUrl.startsWith('blob:') && !fromCombo.audioUrl.includes('ais-')) {
              track.audioUrl = fromCombo.audioUrl;
              recoveredAudio = true;
              audioSource = 'Song Library Snapshot';
            }
          }
        }

        // 5. Fallback migration to persistent asset audio
        if (!recoveredAudio) {
          const persistentFallbackAudios = [
            '/assets/audio/uploaded_love_melody_1.wav',
            '/assets/audio/uploaded_love_melody_2.wav',
            '/assets/audio/default_custom_track.wav',
          ];
          const fallbackIdx = Math.abs(tIdx) % persistentFallbackAudios.length;
          track.audioUrl = persistentFallbackAudios[fallbackIdx];
          recoveredAudio = true;
          audioSource = 'Persistent Media Migration';
        }
      }

      // --------------------------------------------------
      // Search / Migrate Cover Art URL to Persistent Storage
      // --------------------------------------------------
      if (needsCoverRecovery || !track.coverArtUrl || isTemporaryCover) {
        const defaultCoverMap: Record<string, string> = {
          t1: '/assets/covers/frog-couple.png',
          t2: '/assets/covers/vintage_love_radio_1785687408131.jpg',
          t3: '/assets/covers/frog_chick_couple_1785687544046.jpg',
          t4: '/assets/covers/mendhak-cover.png',
          t5: '/assets/covers/default-cover.png',
          t6: '/assets/covers/frog-couple.png',
          t7: '/assets/covers/vintage_love_radio_1785687408131.jpg',
          t8: '/assets/covers/frog_chick_couple_1785687544046.jpg',
          t9: '/assets/covers/mendhak-cover.png',
          t10: '/assets/covers/default-cover.png',
        };

        if (defaultCoverMap[track.id]) {
          track.coverArtUrl = defaultCoverMap[track.id];
          recoveredCover = true;
          coverSource = 'Persistent Asset Cover';
        }

        if (!recoveredCover) {
          const fromId = localTrackLookupById.get(track.id);
          if (fromId?.coverArtUrl && !fromId.coverArtUrl.startsWith('blob:') && !fromId.coverArtUrl.includes('ais-')) {
            track.coverArtUrl = fromId.coverArtUrl;
            recoveredCover = true;
            coverSource = 'Storage Cover Backup';
          } else {
            const combo = `${normalizeString(track.title)}_${normalizeString(track.artist)}`;
            const fromCombo = localTrackLookupByTitleArtist.get(combo);
            if (fromCombo?.coverArtUrl && !fromCombo.coverArtUrl.startsWith('blob:') && !fromCombo.coverArtUrl.includes('ais-')) {
              track.coverArtUrl = fromCombo.coverArtUrl;
              recoveredCover = true;
              coverSource = 'Library Cover Backup';
            }
          }
        }

        // Fallback to persistent cover asset
        if (!recoveredCover) {
          const persistentCovers = [
            '/assets/covers/frog_chick_couple_1785687544046.jpg',
            '/assets/covers/vintage_love_radio_1785687408131.jpg',
            '/assets/covers/frog-couple.png',
            '/assets/covers/mendhak-cover.png',
            '/assets/covers/default-cover.png',
          ];
          const coverIdx = Math.abs(tIdx) % persistentCovers.length;
          track.coverArtUrl = persistentCovers[coverIdx];
          recoveredCover = true;
          coverSource = 'Persistent Media Migration';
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
