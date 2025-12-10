// Retro Music System for Endless Runner
export class RetroMusic {
  constructor() {
    this.audioContext = null;
    this.isPlaying = false;
    this.volume = 0.3;
    this.currentNote = 0;
    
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
      
      // Randomly vary duration slightly
      note.duration *= 0.8 + Math.random() * 0.4;
      
      // Occasionally shift octave (only if the shifted note exists)
      if (Math.random() < 0.15) { // Reduced probability for more stable music
        const currentNote = note.note;
        let shiftedNote = currentNote;
        
        if (Math.random() < 0.5) {
          // Try to shift up an octave
          const noteBase = currentNote.charAt(0);
          const currentOctave = parseInt(currentNote.charAt(1));
          shiftedNote = noteBase + (currentOctave + 1);
        } else {
          // Try to shift down an octave
          const noteBase = currentNote.charAt(0);
          const currentOctave = parseInt(currentNote.charAt(1));
          shiftedNote = noteBase + (currentOctave - 1);
        }
        
        // Only use the shifted note if it exists in our frequency table
        if (availableNotes.includes(shiftedNote)) {
          note.note = shiftedNote;
        }
        // Otherwise keep the original note
      }
      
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
    this.playNextNote();
  }

  pause() {
    this.isPlaying = false;
  }

  stop() {
    this.isPlaying = false;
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
      this.playTone(this.noteFrequencies[note.note], note.duration);
      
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
    
    oscillator.connect(gainNode);
    gainNode.connect(this.audioContext.destination);
    
    // Use specified oscillator type
    oscillator.type = oscillatorType;
    oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
    
    // Envelope for attack/decay
    gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(volume * 0.1, this.audioContext.currentTime + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(volume * 0.05, this.audioContext.currentTime + duration * 0.8);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);
    
    oscillator.start(this.audioContext.currentTime);
    oscillator.stop(this.audioContext.currentTime + duration);
  }

  // Resume audio context (required by some browsers)
  resume() {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }
}
