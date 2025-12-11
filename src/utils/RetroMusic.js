// Retro Music System for Endless Runner
export class RetroMusic {
  constructor() {
    this.audioContext = null;
    this.isPlaying = false;
    this.volume = 0.18; // lower default for more pleasant background music
    this.currentNote = 0;
    this.ambientInterval = null;
    
    // Note frequencies (A4 = 440Hz) - must be defined before melody generation
    this.noteFrequencies = {
      'C3': 130.81, 'D3': 146.83, 'E3': 164.81, 'F3': 174.61,
      'G3': 196.00, 'A3': 220.00, 'B3': 246.94,
      'C4': 261.63, 'D4': 293.66, 'E4': 329.63, 'F4': 349.23,
      'G4': 392.00, 'A4': 440.00, 'B4': 493.88, 'C5': 523.25,
      'D5': 587.33, 'E5': 659.25
    };
    
    // Popular melodies for different background states
    this.melodies = {
      // Dark space theme - Amazing Grace (score < 1000)
      darkSpace: [
        { note: 'G4', duration: 0.4 }, { note: 'C5', duration: 0.4 }, { note: 'E5', duration: 0.4 },
        { note: 'D5', duration: 0.4 }, { note: 'C5', duration: 0.4 }, { note: 'A4', duration: 0.4 },
        { note: 'G4', duration: 0.8 }, { note: 'E4', duration: 0.4 }, { note: 'G4', duration: 0.4 },
        { note: 'A4', duration: 0.4 }, { note: 'G4', duration: 0.4 }, { note: 'E4', duration: 0.4 },
        { note: 'D4', duration: 0.8 }
      ],
      // Blue nebula theme - Für Elise (score 1000-2999)
      blueNebula: [
        { note: 'E5', duration: 0.2 }, { note: 'D5', duration: 0.2 }, { note: 'E5', duration: 0.2 },
        { note: 'D5', duration: 0.2 }, { note: 'E5', duration: 0.2 }, { note: 'B4', duration: 0.2 },
        { note: 'D5', duration: 0.2 }, { note: 'C5', duration: 0.2 }, { note: 'A4', duration: 0.4 },
        { note: 'A4', duration: 0.2 }, { note: 'C4', duration: 0.2 }, { note: 'E4', duration: 0.2 },
        { note: 'A4', duration: 0.2 }, { note: 'B4', duration: 0.4 }
      ],
      // Bright cosmic theme - Clair de Lune (score 3000-4999)
      brightCosmic: [
        { note: 'C5', duration: 0.3 }, { note: 'G4', duration: 0.3 }, { note: 'C5', duration: 0.3 },
        { note: 'G4', duration: 0.3 }, { note: 'C5', duration: 0.3 }, { note: 'E5', duration: 0.3 },
        { note: 'D5', duration: 0.3 }, { note: 'C5', duration: 0.3 }, { note: 'G4', duration: 0.3 },
        { note: 'A4', duration: 0.3 }, { note: 'B4', duration: 0.3 }, { note: 'C5', duration: 0.6 }
      ],
      // White star theme - Ode to Joy (score >= 5000)
      whiteStar: [
        { note: 'E4', duration: 0.3 }, { note: 'E4', duration: 0.3 }, { note: 'F4', duration: 0.3 },
        { note: 'G4', duration: 0.3 }, { note: 'G4', duration: 0.3 }, { note: 'F4', duration: 0.3 },
        { note: 'E4', duration: 0.3 }, { note: 'D4', duration: 0.3 }, { note: 'C4', duration: 0.3 },
        { note: 'C4', duration: 0.3 }, { note: 'D4', duration: 0.3 }, { note: 'E4', duration: 0.3 },
        { note: 'E4', duration: 0.6 }, { note: 'D4', duration: 0.2 }, { note: 'D4', duration: 0.4 }
      ]
    };
    
    // Generate varied melody
    this.melody = this.generateVariedMelody('darkSpace');
    this.currentMelodyType = 'darkSpace';
  }

  init() {
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn('Web Audio API not supported');
    };
  }

  generateVariedMelody(melodyType = 'darkSpace') {
    // Create variations of the specified melody
    const baseMelody = this.melodies[melodyType] || this.melodies.darkSpace;
    const variations = [];
    const availableNotes = Object.keys(this.noteFrequencies);
    
    for (let i = 0; i < baseMelody.length; i++) {
      const note = { ...baseMelody[i] };
      
      // Slightly vary duration for a humanized feel
      note.duration *= 0.9 + Math.random() * 0.2;
      
      variations.push(note);
    }
    return variations;
  }

  switchMelody(melodyType) {
    if (this.melodies[melodyType] && melodyType !== this.currentMelodyType) {
      this.currentMelodyType = melodyType;
      this.melody = this.generateVariedMelody(melodyType);
      this.currentNote = 0; // Reset to beginning of new melody
      
      // If currently playing, the next note will use the new melody
      if (this.isPlaying) {
        // Stop current playback and restart with new melody
        this.stop();
        this.play();
      }
    }
  }

  playGunshot() {
    this.playTone(800, 0.1, 'square', 0.2);
    setTimeout(() => this.playTone(600, 0.08, 'square', 0.15), 50);
  }

  playRockHit() {
    this.playTone(200, 0.3, 'sawtooth', 0.4);
    setTimeout(() => this.playTone(150, 0.2, 'sawtooth', 0.3), 100);
  }

  playExplosion() {
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        const freq = 100 + Math.random() * 200;
        this.playTone(freq, 0.1 + Math.random() * 0.2, 'sawtooth', 0.3);
      }, i * 50);
    }
  }

  play() {
    if (!this.audioContext || this.isPlaying) return;
    
    // Ensure melody is generated
    if (!this.melody || this.melody.length === 0) {
      this.melody = this.generateVariedMelody();
    }
    
    this.isPlaying = true;
    this.currentNote = 0;
    this.startAmbient();
    this.playNextNote();
  }

  pause() {
    this.isPlaying = false;
  }

  stop() {
    this.isPlaying = false;
    this.stopAmbient();
  }

  toggle() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  setVolume(volume) {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  playNextNote() {
    if (!this.isPlaying || !this.audioContext) return;

    const note = this.melody[this.currentNote];
    if (note && this.noteFrequencies[note.note]) {
      // Warm triangle melody and a subtle sine bass
      this.playTone(this.noteFrequencies[note.note], note.duration, 'triangle', this.volume);
      const bassFreq = this.noteFrequencies[note.note] / 2;
      setTimeout(() => {
        this.playTone(bassFreq, note.duration * 0.6, 'sine', this.volume * 0.28);
      }, 30);
      
      this.currentNote = (this.currentNote + 1) % this.melody.length;
      
      // Schedule next note
      setTimeout(() => this.playNextNote(), note.duration * 1000);
    } else {
      // Skip invalid notes or loop back to start
      this.currentNote = (this.currentNote + 1) % this.melody.length;
      setTimeout(() => this.playNextNote(), 1000);
    }
  }

  playTone(frequency, duration, oscillatorType = 'square', volume = this.volume) {
    if (!this.audioContext) return;
    
    // Validate frequency
    if (!frequency || !isFinite(frequency) || frequency <= 0) {
      console.warn('Invalid frequency:', frequency);
      return;
    }

    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();
    const filter = this.audioContext.createBiquadFilter();

    // Gentle low-pass filter for warmth
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, this.audioContext.currentTime);

    oscillator.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    // Use specified oscillator type
    oscillator.type = oscillatorType;
    oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);

    // Softer envelope for pleasant transitions
    const now = this.audioContext.currentTime;
    // clamp values to a small positive number to avoid exponential ramp to 0 errors
    const peak = Math.max(volume * 0.08, 0.0005);
    const sustain = Math.max(volume * 0.02, 0.0002);
    const end = 0.0001;
    gainNode.gain.setValueAtTime(0.00001, now);
    gainNode.gain.linearRampToValueAtTime(peak, now + 0.02);
    try {
      gainNode.gain.exponentialRampToValueAtTime(sustain, now + duration * 0.7);
    } catch (err) {
      // fallback to linear ramp if exponential fails
      gainNode.gain.linearRampToValueAtTime(sustain, now + duration * 0.7);
    }
    try {
      gainNode.gain.exponentialRampToValueAtTime(end, now + duration + 0.02);
    } catch (err) {
      gainNode.gain.linearRampToValueAtTime(end, now + duration + 0.02);
    }

    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
  }

  // Resume audio context (required by some browsers)
  resume() {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }

  startAmbient() {
    if (!this.audioContext) return;
    if (this.ambientInterval) return;
    this.ambientInterval = setInterval(() => {
      const freq = 40 + Math.random() * 30; // low rumble
      this.playTone(freq, 1.2, 'sine', this.volume * 0.06);
    }, 900);
  }

  stopAmbient() {
    if (this.ambientInterval) {
      clearInterval(this.ambientInterval);
      this.ambientInterval = null;
    }
  }
}
