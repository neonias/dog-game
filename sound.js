"use strict";

const GardenAudio = (() => {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const eighth = 60 / 112 / 2;
  const lead = [
    [76, 79, 81, 79, 76, 74, 72, null],
    [77, 81, 84, 81, 79, null, 77, null],
    [76, 79, 81, 79, 84, 83, 79, null],
    [74, 79, 81, 79, 77, 74, 71, null],
    [72, 76, 81, null, 79, 76, 72, null],
    [77, 81, 84, 81, 77, 76, 74, null],
    [77, 74, 72, 74, 79, 77, 74, 71],
    [72, 76, 79, null, 76, 74, 72, null],
  ];
  const chords = [
    [48, 55, 60, 64], [41, 48, 57, 60], [48, 55, 60, 64], [43, 50, 59, 62],
    [45, 52, 60, 64], [41, 48, 57, 60], [50, 57, 60, 65], [48, 55, 60, 64],
  ];

  let context;
  let noise;
  let channel;
  let enabled = true;
  let playing = false;
  let step = 0;
  let nextNote = 0;

  function makeNoise() {
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.7), context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function wake() {
    if (context.state === "suspended" || context.state === "interrupted") {
      context.resume().catch(() => {});
    }
  }

  function sync() {
    if (!playing || !enabled) {
      if (!channel) return;
      const fading = channel;
      fading.gain.setTargetAtTime(0, context.currentTime, 0.014);
      setTimeout(() => fading.disconnect(), 90);
      channel = undefined;
      return;
    }
    if (!AudioContext) return;
    if (!context) {
      context = new AudioContext();
      noise = makeNoise();
    }
    wake();
    if (channel) return;
    channel = context.createGain();
    channel.gain.setValueAtTime(0, context.currentTime);
    channel.gain.setTargetAtTime(0.75, context.currentTime, 0.018);
    channel.connect(context.destination);
    nextNote = context.currentTime + 0.035;
  }

  function note(midi, time, length, volume, type) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    envelope.gain.setValueAtTime(0.001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + 0.013);
    envelope.gain.exponentialRampToValueAtTime(0.001, time + length);
    oscillator.connect(envelope);
    envelope.connect(channel);
    oscillator.start(time);
    oscillator.stop(time + length + 0.015);
  }

  function tick() {
    if (!channel || context.state !== "running") return;
    const now = context.currentTime;
    if (nextNote < now) nextNote = now + 0.012;
    while (nextNote < now + 0.12) {
      const bar = Math.floor(step / 8);
      const beat = step % 8;
      const melody = lead[bar][beat];
      const chord = bar === 6 && beat >= 4 ? chords[3] : chords[bar];
      if (melody !== null) note(melody, nextNote, 0.215, beat % 2 ? 0.048 : 0.064, "triangle");
      if (beat === 0 || beat === 4) {
        note(chord[beat === 0 ? 0 : 1], nextNote, 0.38, 0.06, "sine");
      }
      if (beat === 2 || beat === 6) {
        note(chord[2], nextNote, 0.19, 0.038, "triangle");
        note(chord[3], nextNote + 0.024, 0.16, 0.03, "sine");
      }
      nextNote += eighth;
      step = (step + 1) % (lead.length * 8);
    }
  }

  function grain(time, length, center, end, volume) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = noise;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(center, time);
    filter.frequency.exponentialRampToValueAtTime(end, time + length);
    filter.Q.value = 0.8;
    envelope.gain.setValueAtTime(0.001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + 0.009);
    envelope.gain.exponentialRampToValueAtTime(0.001, time + length);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(channel);
    source.start(time, Math.random() * 0.31, length + 0.01);
  }

  function dig(length = 0.47) {
    if (!channel) return;
    wake();
    const time = context.currentTime + 0.012;
    const strokes = length < 0.35 ? 3 : 4;
    for (let i = 0; i < strokes; i++) {
      const stroke = time + i * length / strokes * 0.93;
      grain(stroke, length < 0.35 ? 0.07 : 0.096, 1580 + (i % 2) * 460, 710, 0.32 - i * 0.035);
      grain(stroke + 0.016, 0.064, 440, 176, 0.22);
    }
  }

  const ela = {
    length: 0.156, pitch: [400, 565, 355], formants: [610, 1230, 2480],
    weight: [0.35, 0.56, 0.09], level: 0.2,
  };
  const penny = {
    length: 0.31, pitch: [145, 246, 93], formants: [310, 745, 1410],
    weight: [0.69, 0.24, 0.07], level: 0.31,
  };

  function woof(time, voice, strength) {
    const oscillator = context.createOscillator();
    const mouth = context.createGain();
    const end = time + voice.length;
    oscillator.type = "sawtooth";
    oscillator.frequency.setValueAtTime(voice.pitch[0], time);
    oscillator.frequency.exponentialRampToValueAtTime(voice.pitch[1], time + voice.length * 0.22);
    oscillator.frequency.exponentialRampToValueAtTime(voice.pitch[2], end);
    mouth.gain.setValueAtTime(0.001, time);
    mouth.gain.exponentialRampToValueAtTime(voice.level * strength, time + 0.027);
    mouth.gain.exponentialRampToValueAtTime(voice.level * strength * 0.46, time + voice.length * 0.58);
    mouth.gain.exponentialRampToValueAtTime(0.001, end);
    voice.formants.forEach((frequency, index) => {
      const filter = context.createBiquadFilter();
      const mix = context.createGain();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(frequency * 0.87, time);
      filter.frequency.exponentialRampToValueAtTime(frequency, time + 0.035);
      filter.frequency.exponentialRampToValueAtTime(frequency * 0.7, end);
      filter.Q.value = 2.4 - index * 0.35;
      mix.gain.value = voice.weight[index];
      oscillator.connect(filter);
      filter.connect(mix);
      mix.connect(mouth);
    });
    mouth.connect(channel);
    grain(time, voice.length * 0.82, voice.formants[1] * 1.3, voice.formants[0],
      voice.level * strength * 0.52);
    oscillator.start(time);
    oscillator.stop(end + 0.012);
  }

  function bark(dog) {
    if (!channel) return;
    wake();
    const time = context.currentTime + 0.015;
    if (dog === "ela") {
      woof(time, ela, 0.85);
      woof(time + 0.17, ela, 0.65);
    } else {
      woof(time, penny, 1);
    }
  }

  function interact(kind) {
    if (!channel) return;
    wake();
    const time = context.currentTime + 0.015;
    if (kind === "drink") {
      for (let lap = 0; lap < 4; lap++) {
        grain(time + lap * 0.13, 0.075, 810 + lap * 96, 1820, 0.12);
      }
    } else {
      grain(time + 0.055, 0.33, 1610, 990, 0.09);
    }
  }

  function fetchCue(result) {
    if (!channel) return;
    const time = context.currentTime + 0.015;
    if (result === "throw") {
      grain(time, 0.17, 840, 404, 0.21);
    } else {
      const melody = result === "catch" ? [76, 79, 84] : [74, 71];
      melody.forEach((midi, i) => note(midi, time + i * 0.078, 0.17, 0.1, "triangle"));
    }
  }

  return {
    available: Boolean(AudioContext),
    setPlaying(value) {
      playing = value;
      sync();
    },
    toggle() {
      enabled = !enabled;
      sync();
      return enabled;
    },
    rewind() { step = 0; },
    tick, dig, bark, interact, fetchCue,
  };
})();
