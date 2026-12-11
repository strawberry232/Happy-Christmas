import { emit, on, state } from './state.js';

export const TRACKS = [
  { title: 'Pale Embers', file: 'pale-embers.mp3', volumeScale: 1 },
  { title: 'Jingle Bell Rock', file: 'jingle-bell-rock.mp3', volumeScale: .47 },
  { title: 'Santa Tell Me', file: 'santa-tell-me.mp3', volumeScale: .32 },
  { title: 'Differences', file: 'differences.mp3', volumeScale: .36 },
];

const bgmVolume = .60;
const fadeIn = .28;
const fadeOut = .24;
const spaceMusic = { volume: .75, dry: .65, wet: .45, cutoff: 5400, transition: 1.05 };
const cabinMusic = { volume: 1, dry: 1, wet: 0, transition: .8 };
const feedbackMix = {
  stocking: { gain: 1.9, shelf: 3.5, frequency: 2200 },
  gift: { gain: 1.65, shelf: 3.8, frequency: 2400 },
  'ball-burst': { gain: 1.75, shelf: 3.5, frequency: 2100 },
  ornament: { gain: 1.75, shelf: 3.5, frequency: 2100 },
};

function createSpaceImpulse(context) {
  const sampleRate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.round(sampleRate * 3.2), sampleRate);
  let seed = 67439;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    const delay = Math.round(sampleRate * (channel === 0 ? .024 : .032));
    let energy = 0;
    for (let i = delay; i < samples.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const time = (i - delay) / sampleRate;
      const end = Math.min(1, (samples.length - 1 - i) / (.18 * sampleRate));
      const envelope = (1 - Math.exp(-75 * time)) * Math.exp(-2.24 * time) * end * end;
      const sample = (seed / 0x80000000 - 1) * envelope;
      samples[i] = sample;
      energy += sample * sample;
    }
    // Calibrate the diffuse tail so the lower dry gain still leaves a present music bed.
    const gain = 1.68 / Math.sqrt(energy);
    for (let i = delay; i < samples.length; i++) samples[i] *= gain;
  }
  return buffer;
}

export function createAudio() {
  let context;
  let master;
  let output;
  let musicDuck;
  let musicDry;
  let musicWet;
  let musicTone;
  let musicLevel;
  const feedbackOutputs = new Map();
  let filter;
  let analyser;
  let sample;
  let noise;
  let recordNoise;
  let request;
  let trackBuffer;
  let transport;
  let localBuffer;
  let localTitle;
  let playbackOffset = 0;
  let transportEpoch = 0;
  let importEpoch = 0;
  let selected = 0;
  let hum;
  let level = 0;
  let lastSfx = -Infinity;

  function noiseBuffer(seconds, crackle = false) {
    const buffer = context.createBuffer(1, Math.floor(seconds * context.sampleRate), context.sampleRate);
    const data = buffer.getChannelData(0);
    let tail = 0;
    for (let i = 0; i < data.length; i++) {
      if (crackle && Math.random() < 0.00045) tail = (Math.random() - 0.5) * 0.85;
      data[i] = crackle ? (Math.random() - 0.5) * 0.04 + tail : Math.random() * 2 - 1;
      tail *= 0.84;
    }
    return buffer;
  }

  function ramp(parameter, value, seconds, exponential = false) {
    const now = context.currentTime;
    const current = parameter.value;
    if (parameter.cancelAndHoldAtTime) parameter.cancelAndHoldAtTime(now);
    else parameter.cancelScheduledValues(now);
    parameter.setValueAtTime(current, now);
    if (exponential) parameter.exponentialRampToValueAtTime(value, now + seconds);
    else parameter.linearRampToValueAtTime(value, now + seconds);
  }

  function applyMode(immediate = false) {
    if (!context) return;
    const inSpace = state.mode === 'IN_SPACE';
    const open = Math.min(20000, context.sampleRate * .46);
    const mix = inSpace ? spaceMusic : cabinMusic;
    const settings = [
      [filter.frequency, inSpace ? 450 : open, .8, true],
      [master.gain, inSpace ? .45 : 1, .8],
      [musicLevel.gain, mix.volume, mix.transition],
      [musicDry.gain, mix.dry, mix.transition],
      [musicWet.gain, mix.wet, mix.transition],
      [musicTone.frequency, mix.cutoff ?? open, mix.transition, true],
    ];
    for (const [parameter, value, seconds, exponential] of settings) {
      if (immediate) parameter.value = value;
      else ramp(parameter, value, seconds, exponential);
    }
  }

  function connectMusic() {
    musicDuck = context.createGain();
    musicDry = context.createGain();
    musicWet = context.createGain();
    musicLevel = context.createGain();
    musicTone = context.createBiquadFilter();
    musicTone.type = 'lowpass';
    musicTone.Q.value = .20;
    const reverb = context.createConvolver();
    reverb.normalize = false;
    reverb.buffer = createSpaceImpulse(context);
    musicDuck.connect(musicDry).connect(musicLevel);
    musicDuck.connect(reverb).connect(musicTone).connect(musicWet).connect(musicLevel);
    musicLevel.connect(output);
  }

  function unlock() {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return Promise.resolve(false);
    try {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        output = context.createGain();
        output.gain.value = state.audioMuted ? 0 : 1;
        connectMusic();
        for (const [kind, mix] of Object.entries(feedbackMix)) {
          const bus = context.createGain();
          const shelf = context.createBiquadFilter();
          bus.gain.value = mix.gain;
          shelf.type = 'highshelf';
          shelf.frequency.value = mix.frequency;
          shelf.gain.value = mix.shelf;
          bus.connect(shelf).connect(master);
          feedbackOutputs.set(kind, bus);
        }
        filter = context.createBiquadFilter();
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -4;
        limiter.knee.value = 3;
        limiter.ratio.value = 12;
        limiter.attack.value = .003;
        limiter.release.value = .14;
        analyser = context.createAnalyser();
        filter.type = 'lowpass';
        filter.Q.value = 0.30;
        analyser.fftSize = 512;
        sample = new Float32Array(analyser.fftSize);
        applyMode(true);
        master.connect(filter).connect(output);
        output.connect(limiter).connect(analyser).connect(context.destination);
        noise = noiseBuffer(0.82);
        recordNoise = noiseBuffer(3.4, true);
      }
      if (context.state === 'running') {
        syncHum();
        return Promise.resolve(true);
      }
      return context.resume().then(() => {
        syncHum();
        return context.state === 'running';
      }, () => false);
    } catch {
      return Promise.resolve(false);
    }
  }

  function voice(output, at, frequency, seconds, volume, type = 'sine', attack = 0.016, endNote = frequency) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    if (frequency !== endNote) oscillator.frequency.exponentialRampToValueAtTime(endNote, at + seconds * 0.80);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    oscillator.connect(gain).connect(output);
    oscillator.start(at);
    oscillator.stop(at + seconds + 0.012);
  }

  function texture(output, at, seconds, volume, cutoff, type = 'bandpass') {
    const source = context.createBufferSource();
    const shape = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noise;
    shape.type = type;
    shape.frequency.setValueAtTime(cutoff, at);
    shape.frequency.exponentialRampToValueAtTime(Math.max(40, cutoff * 0.59), at + seconds);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(0.022, seconds * 0.24));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(shape).connect(gain).connect(output);
    source.start(at);
    source.stop(at + seconds + 0.006);
  }

  function playSfx(kind) {
    if (state.audioMuted || !context || context.state !== 'running') return;
    const now = context.currentTime;
    if (now - lastSfx < .043) return;
    lastSfx = now;
    const t = now + 0.009;
    const feedback = feedbackOutputs.get(kind);
    if (feedback && transport) {
      ramp(musicDuck.gain, .80, .028);
      musicDuck.gain.setValueAtTime(.80, now + .14);
      musicDuck.gain.linearRampToValueAtTime(1, now + .45);
    }
    if (kind === 'needle') {
      texture(master, t, 0.085, 0.14, 1720, 'highpass');
      voice(master, t, 285, 0.061, 0.048, 'triangle', 0.006, 125);
    } else if (kind === 'bells') {
      [1175, 1568, 1320, 1760].forEach((f, i) => {
        voice(master, t + i * 0.065, f, 0.38, 0.033, 'sine', 0.01);
        voice(master, t + i * 0.065, f * 2.72, 0.22, 0.011, 'sine', 0.007);
      });
    } else if (kind === 'drawer') {
      texture(master, t, .34, .073, 480);
      voice(master, t + .27, 252, .071, .028, 'triangle', .008, 118);
    } else if (kind === 'blanket') {
      texture(master, t, .37, .054, 770);
      texture(master, t + .085, .16, .040, 1540);
    } else if (kind === 'hollow') {
      voice(master, t, 235, .23, .043, 'sine', .018, 148);
      voice(master, t + .091, 345, .135, .026, 'sine', .011, 480);
      voice(master, t + .17, 505, .086, .014, 'sine', .008, 358);
    } else if (kind === 'straw-hat') {
      texture(master, t, .27, .035, 920);
      for (const [index, pitch] of [784, 988, 1319].entries()) {
        voice(master, t + index * .055, pitch, .24, .029, 'sine', .012);
      }
    } else if (kind === 'cookie') {
      texture(master, t, .070, .13, 2040);
      texture(master, t + .039, .088, .069, 1530);
      voice(master, t, 233, .065, .018, 'triangle', .005, 108);
    } else if (kind === 'log-pose') {
      for (const [index, at] of [0, .067, .15, .257, .42, .62].entries()) {
        voice(master, t + at, 1050 - index * 75, .035, .026, 'triangle', .005, 510);
      }
      voice(master, t + .69, 610, .15, .031, 'sine', .008, 500);
    } else if (kind === 'ball-burst' || kind === 'ornament') {
      const glass = kind === 'ornament';
      texture(feedback, t, .078, glass ? .061 : .095, 2440, 'highpass');
      voice(feedback, t, glass ? 469 : 369, .108, .043, 'sine', .004, glass ? 207 : 135);
      voice(feedback, t + .024, glass ? 2080 : 1570, .175, .025, 'sine', .006, glass ? 1620 : 980);
      voice(feedback, t + .061, glass ? 2670 : 1920, .14, .014, 'sine', .006, glass ? 2200 : 1390);
    } else if (kind === 'stocking') {
      texture(feedback, t, .19, .051, 1760);
      texture(feedback, t + .042, .093, .025, 2980, 'highpass');
      voice(feedback, t + .041, 1160, .18, .032, 'sine', .006, 920);
      voice(feedback, t + .092, 1530, .19, .024, 'sine', .006, 1260);
      voice(feedback, t + .111, 2780, .14, .012, 'sine', .005, 2400);
    } else if (kind === 'mug') {
      voice(master, t, 449, .13, .027, 'triangle', .008, 320);
      texture(master, t + .034, .25, .037, 1260);
    } else if (kind === 'vinyl-control') {
      texture(master, t, .055, .063, 1460, 'highpass');
      voice(master, t, 209, .043, .028, 'triangle', .005, 135);
    } else if (kind === 'vinyl-sleeve' || kind === 'gift-wrap') {
      texture(master, t, .21, .066, 1180);
      voice(master, t + .14, 239, .063, .023, 'triangle', .007, 135);
    } else if (kind === 'gift-tap') {
      voice(master, t, 460, .13, .028, 'sine', .008, 565);
    } else if (kind === 'gift') {
      texture(feedback, t, .10, .133, 2070, 'highpass');
      texture(feedback, t + .036, .23, .063, 1140);
      voice(feedback, t, 148, .16, .062, 'sine', .005, 54);
      [988, 1319, 1661, 1976].forEach((note, index) => {
        voice(feedback, t + .064 + .026 * index, note, .27 - .024 * index,
          .033 - .005 * index, 'sine', .006);
      });
      voice(feedback, t + .143, 2960, .17, .012, 'sine', .006);
    }
  }

  function syncHum() {
    if (!context || context.state !== 'running') return;
    const now = context.currentTime;
    if (state.zeroGravity && !hum) {
      voice(master, now + 0.006, 83, 0.82, 0.064, 'sine', 0.15, 48);
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.type = 'sine';
      tone.frequency.value = 56;
      gain.gain.value = 0;
      tone.connect(gain).connect(master);
      tone.start();
      gain.gain.linearRampToValueAtTime(0.037, now + 0.50);
      hum = { tone, gain };
    } else if (!state.zeroGravity && hum) {
      ramp(hum.gain.gain, 0, 0.42);
      hum.tone.stop(now + 0.44);
      hum = undefined;
    }
  }

  function disconnectTrack(playing) {
    playing.source.disconnect();
    playing.crackle.disconnect();
    playing.surface.disconnect();
    playing.bus.disconnect();
  }

  async function play() {
    if (transport) return true;
    const epoch = ++transportEpoch;
    const ready = await unlock();
    if (!ready || epoch !== transportEpoch) return false;
    const track = TRACKS[selected];
    const isLocal = Boolean(localBuffer);
    let buffer = localBuffer ?? trackBuffer;

    if (!buffer) {
      const controller = new AbortController();
      request = controller;
      try {
        const url = import.meta.env.BASE_URL + 'audio/' + track.file;
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error('Unable to load ' + track.file);
        const data = await response.arrayBuffer();
        if (epoch !== transportEpoch) return false;
        buffer = await context.decodeAudioData(data);
        if (epoch !== transportEpoch) return false;
        trackBuffer = buffer;
      } catch {
        if (epoch === transportEpoch && !controller.signal.aborted) {
          emit('audio:notice', '无法播放 ' + track.title);
        }
        return false;
      } finally {
        if (request === controller) request = undefined;
      }
    }

    const now = context.currentTime;
    const offset = isLocal ? playbackOffset % buffer.duration : playbackOffset;
    const remaining = buffer.duration - offset;
    const targetGain = bgmVolume * (isLocal ? 1 : track.volumeScale);
    const bus = context.createGain();
    bus.gain.setValueAtTime(0, now);
    bus.gain.linearRampToValueAtTime(targetGain, now + Math.min(fadeIn, remaining / 2));
    if (!isLocal) {
      bus.gain.setValueAtTime(targetGain, now + remaining - Math.min(fadeOut, remaining / 2));
      bus.gain.linearRampToValueAtTime(0, now + remaining);
    }
    bus.connect(musicDuck);

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = isLocal;
    source.connect(bus);
    const crackle = context.createBufferSource();
    crackle.buffer = recordNoise;
    crackle.loop = true;
    const surface = context.createGain();
    surface.gain.value = .022;
    crackle.connect(surface).connect(bus);
    const playing = { bus, source, crackle, surface, began: now, offset };
    transport = playing;
    source.addEventListener('ended', () => {
      if (transport !== playing) return;
      transport = undefined;
      playbackOffset = 0;
      crackle.stop();
      disconnectTrack(playing);
      emit('audio:ended');
    }, { once: true });
    crackle.start(now);
    source.start(now, offset);
    return true;
  }

  function pause() {
    transportEpoch++;
    request?.abort();
    request = undefined;
    if (!transport) return;
    const playing = transport;
    transport = undefined;
    const now = context.currentTime;
    const offset = playing.offset + now - playing.began;
    const duration = playing.source.buffer.duration;
    const remaining = playing.source.loop ? fadeOut : duration - offset;
    const release = Math.max(0, Math.min(fadeOut, remaining));
    const pauseAt = offset + release;
    playbackOffset = playing.source.loop ? pauseAt % duration :
      pauseAt < duration - .01 ? pauseAt : 0;
    ramp(playing.bus.gain, 0, release);
    playing.source.stop(now + release);
    playing.crackle.stop(now + release);
    window.setTimeout(() => disconnectTrack(playing), (release + .05) * 1000);
  }

  function current() {
    return localBuffer ? { title: localTitle, index: -1, local: true } :
      { title: TRACKS[selected].title, index: selected, local: false };
  }

  function selectTrack(index) {
    importEpoch++;
    pause();
    localBuffer = undefined;
    trackBuffer = undefined;
    playbackOffset = 0;
    selected = (index + TRACKS.length) % TRACKS.length;
    emit('audio:track', current());
  }

  async function loadLocal(file) {
    const epoch = ++importEpoch;
    if (!/\.(mp3|ogg)$/i.test(file.name)) {
      emit('audio:notice', '请选择 MP3 或 OGG 文件');
      return;
    }
    try {
      if (!await unlock()) throw new Error('Audio unavailable');
      const buffer = await context.decodeAudioData(await file.arrayBuffer());
      if (epoch !== importEpoch) return;
      pause();
      localBuffer = buffer;
      localTitle = file.name.replace(/\.[^.]+$/, '');
      trackBuffer = undefined;
      playbackOffset = 0;
      emit('audio:track', current());
      emit('audio:local-ready');
    } catch {
      if (epoch === importEpoch) emit('audio:notice', '无法读取这段音频');
    }
  }

  document.addEventListener('dragover', event => {
    if (Array.from(event.dataTransfer?.types ?? []).includes('Files')) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    }
  });
  document.addEventListener('drop', event => {
    const files = [...(event.dataTransfer?.files ?? [])];
    if (!files.length) return;
    event.preventDefault();
    void loadLocal(files.find(file => /\.(mp3|ogg)$/i.test(file.name)) ?? files[0]);
  });

  on('audio:unlock', () => { void unlock(); });
  on('audio:sfx', kind => {
    if (state.audioMuted) return;
    if (context?.state === 'running') playSfx(kind);
    else void unlock().then(ready => { if (ready) playSfx(kind); });
  });
  on('mode', () => applyMode());
  on('audioMuted', () => { if (output) ramp(output.gain, state.audioMuted ? 0 : 1, .12); });
  on('zeroGravity', syncHum);

  function update(delta) {
    let energy = 0;
    if (analyser && context.state === 'running' && !state.audioMuted) {
      analyser.getFloatTimeDomainData(sample);
      for (const amplitude of sample) energy += amplitude * amplitude;
      energy = Math.min(1, Math.sqrt(energy / sample.length) * 7.2);
    }
    level += (energy - level) * (1 - Math.exp(-delta * (energy > level ? 12 : 5.5)));
    state.audioLevel = level < 0.0005 ? 0 : level;
  }

  return { unlock, play, pause, selectTrack, current, update };
}

