export interface ExtractedSongMetadata {
  title: string;
  artist: string;
  duration: number;
  coverBlob: Blob | null;
  coverMimeType: string | null;
}

function getAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    try {
      const audio = new Audio();
      const url = URL.createObjectURL(file);
      audio.src = url;
      audio.onloadedmetadata = () => {
        const dur = Math.round(audio.duration) || 180;
        URL.revokeObjectURL(url);
        resolve(dur);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(180);
      };
    } catch {
      resolve(180);
    }
  });
}

// Pure browser-native ID3v2 tag parser (zero external dependencies)
async function parseId3v2Tags(file: File): Promise<{
  title?: string;
  artist?: string;
  coverBlob?: Blob;
  coverMimeType?: string;
}> {
  // Read first 512KB for ID3 header
  const headerSize = Math.min(file.size, 512 * 1024);
  const buffer = await file.slice(0, headerSize).arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // Check ID3 magic "ID3"
  if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return {};
  }

  const version = bytes[3]; // e.g. 3 or 4
  const tagSize = ((bytes[6] & 0x7f) << 21) | ((bytes[7] & 0x7f) << 14) | ((bytes[8] & 0x7f) << 7) | (bytes[9] & 0x7f);

  let offset = 10;
  const maxOffset = Math.min(bytes.length, tagSize + 10);

  let title: string | undefined;
  let artist: string | undefined;
  let coverBlob: Blob | undefined;
  let coverMimeType: string | undefined;

  const decoder = new TextDecoder('utf-8');
  const latin1Decoder = new TextDecoder('iso-8859-1');

  function decodeText(start: number, length: number, encodingByte: number): string {
    if (length <= 0 || start + length > bytes.length) return '';
    try {
      if (encodingByte === 1 || encodingByte === 2) {
        // UTF-16
        const textBytes = bytes.slice(start, start + length);
        const str = new TextDecoder('utf-16').decode(textBytes);
        return str.replace(/\0/g, '').trim();
      } else if (encodingByte === 3) {
        // UTF-8
        return decoder.decode(bytes.slice(start, start + length)).replace(/\0/g, '').trim();
      } else {
        // ISO-8859-1
        return latin1Decoder.decode(bytes.slice(start, start + length)).replace(/\0/g, '').trim();
      }
    } catch {
      return '';
    }
  }

  while (offset + 10 < maxOffset) {
    // Read 4-char frame ID
    const frameId = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    if (!frameId.match(/^[A-Z0-9]{4}$/)) break;

    let frameSize = 0;
    if (version === 4) {
      frameSize = ((bytes[offset + 4] & 0x7f) << 21) | ((bytes[offset + 5] & 0x7f) << 14) | ((bytes[offset + 6] & 0x7f) << 7) | (bytes[offset + 7] & 0x7f);
    } else {
      frameSize = view.getUint32(offset + 4, false);
    }

    if (frameSize <= 0 || offset + 10 + frameSize > bytes.length) break;

    const frameDataStart = offset + 10;
    const encodingByte = bytes[frameDataStart];

    if (frameId === 'TIT2') {
      title = decodeText(frameDataStart + 1, frameSize - 1, encodingByte);
    } else if (frameId === 'TPE1') {
      artist = decodeText(frameDataStart + 1, frameSize - 1, encodingByte);
    } else if (frameId === 'APIC') {
      try {
        let p = frameDataStart + 1; // skip encoding byte
        let mime = 'image/jpeg';
        let mimeEnd = p;
        while (mimeEnd < frameDataStart + frameSize && bytes[mimeEnd] !== 0) {
          mimeEnd++;
        }
        if (mimeEnd > p) {
          mime = latin1Decoder.decode(bytes.slice(p, mimeEnd));
        }
        p = mimeEnd + 1; // skip null
        p++; // skip picture type byte

        // skip description
        while (p < frameDataStart + frameSize && bytes[p] !== 0) {
          p++;
        }
        p++; // skip null byte

        if (p < frameDataStart + frameSize) {
          const imgBytes = bytes.slice(p, frameDataStart + frameSize);
          coverMimeType = mime || 'image/jpeg';
          coverBlob = new Blob([imgBytes], { type: coverMimeType });
        }
      } catch (apicErr) {
        console.warn('APIC parse note:', apicErr);
      }
    }

    offset += 10 + frameSize;
  }

  return { title, artist, coverBlob, coverMimeType };
}

export async function extractMetadataFromAudioFile(file: File): Promise<ExtractedSongMetadata> {
  const duration = await getAudioDuration(file);

  let title = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').replace(/-/g, ' ').trim();
  let artist = 'Mendhak FM';
  let coverBlob: Blob | null = null;
  let coverMimeType: string | null = null;

  // Split "Artist - Title" filename if present
  if (file.name.includes(' - ')) {
    const rawName = file.name.replace(/\.[^/.]+$/, '');
    const parts = rawName.split(' - ');
    if (parts.length >= 2) {
      artist = parts[0].trim();
      title = parts.slice(1).join(' - ').trim();
    }
  }

  try {
    const parsed = await parseId3v2Tags(file);
    if (parsed.title) title = parsed.title;
    if (parsed.artist) artist = parsed.artist;
    if (parsed.coverBlob) coverBlob = parsed.coverBlob;
    if (parsed.coverMimeType) coverMimeType = parsed.coverMimeType;
  } catch (err) {
    console.warn('ID3 tag parse note:', err);
  }

  return {
    title,
    artist,
    duration,
    coverBlob,
    coverMimeType,
  };
}
