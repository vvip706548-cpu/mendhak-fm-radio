/**
 * Web Audio API Synthesizer for Mendhak FM
 * Generates clean, crystal-clear ambient music without background static or noise.
 */

class AudioSynth {
  private ctx: AudioContext | null = null;
  private isPlaying: boolean = false;
  private masterGain: GainNode | null = null;
  private currentNotes: number[] = [261.63, 329.63, 392.00, 493.88]; // Default Cmaj7
  private arpeggioTimer: number | null = null;
  private currentNoteIndex: number = 0;
  private volume: number = 0.8;

  private initContext() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioContextClass();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public playTrack(notes: number[]) {
    this.initContext();
    this.currentNotes = notes && notes.length > 0 ? notes : [261.63, 329.63, 392.00, 493.88];
    this.isPlaying = true;

    this.startArpeggio();
  }

  private startArpeggio() {
    this.stopArpeggio();

    const playTone = () => {
      if (!this.isPlaying || !this.ctx || !this.masterGain) return;

      const freq = this.currentNotes[this.currentNoteIndex];
      this.currentNoteIndex = (this.currentNoteIndex + 1) % this.currentNotes.length;

      // Create warm oscillator for soft bell/piano chime
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sine';
      osc2.type = 'triangle';

      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      osc2.frequency.setValueAtTime(freq * 1.002, this.ctx.currentTime); // Soft chorus effect

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(800, this.ctx.currentTime);

      const now = this.ctx.currentTime;
      noteGain.gain.setValueAtTime(0, now);
      noteGain.gain.linearRampToValueAtTime(0.18, now + 0.12);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(noteGain);
      noteGain.connect(this.masterGain);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 2.3);
      osc2.stop(now + 2.3);
    };

    // Play every 750ms for soothing tempo
    playTone();
    this.arpeggioTimer = window.setInterval(playTone, 750);
  }

  private stopArpeggio() {
    if (this.arpeggioTimer !== null) {
      clearInterval(this.arpeggioTimer);
      this.arpeggioTimer = null;
    }
  }

  public stop() {
    this.isPlaying = false;
    this.stopArpeggio();
  }

  public setVolume(vol: number) {
    this.volume = vol;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.1);
    }
  }

  /**
   * Play clean 0.8 second radio tuning sound exactly ONCE when connecting.
   * Then complete silence.
   */
  public playRadioTuningSound(durationMs = 800) {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const durationSec = durationMs / 1000;

    // Clean sine-wave frequency dial sweep
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + durationSec * 0.7);
    osc.frequency.exponentialRampToValueAtTime(440, now + durationSec);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.1);
    gain.gain.setValueAtTime(0.12, now + durationSec - 0.1);
    gain.gain.linearRampToValueAtTime(0, now + durationSec);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + durationSec);
  }

  public playTuningClick() {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.05);

    clickGain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    clickGain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

    osc.connect(clickGain);
    clickGain.connect(this.masterGain);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.05);
  }

  public playChimeEffect() {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C6, E6, G6, C7
    notes.forEach((freq, idx) => {
      const now = (this.ctx?.currentTime || 0) + idx * 0.08;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

      osc.connect(gain);
      gain.connect(this.masterGain!);

      osc.start(now);
      osc.stop(now + 0.85);
    });
  }

  /**
   * Realistic soft page-turn paper swoosh sound effect
   */
  public playPageTurnSound() {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;

    // Filtered noise swoosh for paper rustle
    const bufferSize = this.ctx.sampleRate * 0.25;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(400, now + 0.22);
    filter.Q.setValueAtTime(2, now);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0, now);
    noiseGain.gain.linearRampToValueAtTime(0.08, now + 0.05);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    // Soft sine sweep for paper glide
    const sineOsc = this.ctx.createOscillator();
    const sineGain = this.ctx.createGain();
    sineOsc.type = 'sine';
    sineOsc.frequency.setValueAtTime(450, now);
    sineOsc.frequency.exponentialRampToValueAtTime(180, now + 0.2);

    sineGain.gain.setValueAtTime(0, now);
    sineGain.gain.linearRampToValueAtTime(0.04, now + 0.04);
    sineGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);

    sineOsc.connect(sineGain);
    sineGain.connect(this.masterGain);

    noise.start(now);
    noise.stop(now + 0.25);

    sineOsc.start(now);
    sineOsc.stop(now + 0.22);
  }

  private letterTimer: number | null = null;
  private isLetterMusicPlaying: boolean = false;

  /**
   * Continuous soft background music box melody for reading love letters
   */
  public playDiscoveryChime() {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const chimeFreqs = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    chimeFreqs.forEach((freq, idx) => {
      const startTime = now + idx * 0.1;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.12, startTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.8);

      osc.connect(gain);
      gain.connect(this.masterGain!);

      osc.start(startTime);
      osc.stop(startTime + 0.85);
    });
  }

  public startSoftLetterMusic(preset: string = 'soft_piano') {
    this.initContext();
    this.stopSoftLetterMusic();
    this.isLetterMusicPlaying = true;

    // Gentle dreamlike scale (F Major / C Major 7 lullaby frequencies)
    const melodyNotes =
      preset === 'gentle_chimes'
        ? [523.25, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25] // High chime
        : preset === 'lofi_breeze'
        ? [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63] // Warm lofi
        : [349.23, 440.0, 523.25, 659.25, 698.46, 659.25, 523.25, 440.0]; // Fmaj7 Soft Piano Lullaby

    let noteIdx = 0;

    const playLetterNote = () => {
      if (!this.isLetterMusicPlaying || !this.ctx || !this.masterGain) return;

      const freq = melodyNotes[noteIdx];
      noteIdx = (noteIdx + 1) % melodyNotes.length;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sine';
      osc2.type = 'triangle';

      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.003, now); // Sweet chorus

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(750, now);

      noteGain.gain.setValueAtTime(0, now);
      noteGain.gain.linearRampToValueAtTime(0.09, now + 0.15);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(noteGain);
      noteGain.connect(this.masterGain);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 2.9);
      osc2.stop(now + 2.9);
    };

    playLetterNote();
    this.letterTimer = window.setInterval(playLetterNote, 1100);
  }

  public stopSoftLetterMusic() {
    this.isLetterMusicPlaying = false;
    if (this.letterTimer !== null) {
      clearInterval(this.letterTimer);
      this.letterTimer = null;
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }
}

export const audioSynth = new AudioSynth();

