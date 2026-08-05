import fs from 'fs';
import path from 'path';

function createWavBuffer(
  durationSec = 20,
  notes = [261.63, 329.63, 392.00, 493.88], // Base chords
  bpm = 60,
  type = 'ambient'
) {
  const sampleRate = 44100;
  const numChannels = 2;
  const bytesPerSample = 2;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const dataSize = totalSamples * numChannels * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // Chunk size
  buffer.writeUInt16LE(1, 20);  // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * bytesPerSample, 28); // Byte rate
  buffer.writeUInt16LE(numChannels * bytesPerSample, 32); // Block align
  buffer.writeUInt16LE(16, 34); // Bits per sample

  // data chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  const beatDuration = 60 / bpm;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    let left = 0;
    let right = 0;

    // Harmonic chord generation
    const currentNoteIndex = Math.floor(t / beatDuration) % notes.length;
    const baseFreq = notes[currentNoteIndex];
    const octaveFreq = baseFreq * 2;
    const fifthFreq = baseFreq * 1.4983;

    // Smooth envelope per beat
    const beatPhase = (t % beatDuration) / beatDuration;
    const env = Math.exp(-3 * beatPhase) * 0.4 + 0.1;

    // Main melodic waves
    const wave1 = Math.sin(2 * Math.PI * baseFreq * t);
    const wave2 = Math.sin(2 * Math.PI * octaveFreq * t) * 0.3;
    const wave3 = Math.sin(2 * Math.PI * fifthFreq * t) * 0.2;

    let signal = (wave1 + wave2 + wave3) * env * 0.35;

    // Add gentle ambient warmth / vinyl whisper
    const vinylNoise = (Math.random() - 0.5) * 0.015;
    signal += vinylNoise;

    // Fade in and out at start/end for seamless looping
    let fade = 1.0;
    if (t < 1.0) fade = t;
    if (t > durationSec - 1.0) fade = durationSec - t;

    signal *= fade;

    // Stereo spatial panning
    const panLeft = 0.5 + 0.2 * Math.sin(2 * Math.PI * 0.1 * t);
    const panRight = 0.5 - 0.2 * Math.sin(2 * Math.PI * 0.1 * t);

    left = Math.max(-1, Math.min(1, signal * panLeft));
    right = Math.max(-1, Math.min(1, signal * panRight));

    const leftInt = Math.floor(left * 32767);
    const rightInt = Math.floor(right * 32767);

    buffer.writeInt16LE(leftInt, offset);
    buffer.writeInt16LE(rightInt, offset + 2);
    offset += 4;
  }

  return buffer;
}

const audioFiles = [
  { name: 'starry_night_lullaby.wav', notes: [261.63, 329.63, 392.00, 493.88], bpm: 60 },
  { name: 'moonlight_serenade.wav', notes: [220.00, 261.63, 329.63, 392.00], bpm: 65 },
  { name: 'sunrise_dewdrops.wav', notes: [293.66, 369.99, 440.00, 554.37], bpm: 82 },
  { name: 'morning_coffee_smile.wav', notes: [261.63, 329.63, 392.00, 440.00], bpm: 78 },
  { name: 'raindrops_on_leaves.wav', notes: [174.61, 220.00, 261.63, 329.63], bpm: 72 },
  { name: 'warm_blanket_melody.wav', notes: [196.00, 246.94, 293.66, 329.63], bpm: 68 },
  { name: 'golden_hour_smile.wav', notes: [261.63, 329.63, 392.00, 523.25], bpm: 85 },
  { name: 'butterflies_in_my_heart.wav', notes: [220.00, 293.66, 349.23, 440.00], bpm: 80 },
  { name: 'eternal_piano_waltz.wav', notes: [130.81, 164.81, 196.00, 246.94], bpm: 56 },
  { name: 'infinite_heartbeats.wav', notes: [146.83, 174.61, 220.00, 261.63], bpm: 60 },
  { name: 'uploaded_love_melody_1.wav', notes: [261.63, 329.63, 392.00, 523.25], bpm: 75 },
  { name: 'uploaded_love_melody_2.wav', notes: [220.00, 261.63, 329.63, 440.00], bpm: 70 },
  { name: 'default_custom_track.wav', notes: [261.63, 329.63, 392.00, 493.88], bpm: 72 },
];

const targetDir = path.join(process.cwd(), 'public', 'assets', 'audio');
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

console.log('Generating persistent WAV audio files in /public/assets/audio ...');

audioFiles.forEach((file) => {
  const filePath = path.join(targetDir, file.name);
  const buf = createWavBuffer(25, file.notes, file.bpm);
  fs.writeFileSync(filePath, buf);
  console.log(`✓ Created ${file.name} (${(buf.length / 1024).toFixed(1)} KB)`);
});

console.log('Audio file generation completed!');
