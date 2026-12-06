const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { transformSync } = require('esbuild');

const root = path.resolve(__dirname, '../..');

function loadVoiceModule(windowOverrides = {}) {
  const filename = path.join(root, 'lib/voiceGreeting.ts');
  const code = transformSync(fs.readFileSync(filename, 'utf8'), { loader: 'ts', format: 'cjs' }).code;
  const storage = new Map();
  const localStorage = {
    getItem: key => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, val) => storage.set(key, String(val)),
    removeItem: key => storage.delete(key)
  };
  const spoken = [];
  const speechSynthesis = {
    cancelCalls: 0,
    cancel() { this.cancelCalls++; },
    getVoices: () => windowOverrides.voices || [],
    speak(utterance) { spoken.push(utterance); }
  };

  class MockUtterance {
    constructor(text) {
      this.text = text;
      this.lang = '';
      this.rate = 1;
      this.pitch = 1;
      this.volume = 1;
      this.voice = null;
    }
  }

  const windowObj = {
    localStorage,
    speechSynthesis,
    ...windowOverrides
  };
  const exports = {};
  const sandbox = {
    exports,
    module: { exports },
    window: windowObj,
    localStorage,
    SpeechSynthesisUtterance: MockUtterance,
    Audio: windowOverrides.Audio || function MockAudio(src) {
      this.src = src;
      this.volume = 1;
      this.play = () => Promise.resolve();
      this.pause = () => {};
    },
    setTimeout,
    clearTimeout
  };
  vm.runInNewContext(code, sandbox, { filename });
  return { mod: sandbox.module.exports, storage, spoken, speechSynthesis };
}

test('normalizeVoiceConfig clamps ranges and rejects invalid modes cleanly', () => {
  const { mod } = loadVoiceModule();
  const normalized = mod.normalizeVoiceConfig({
    mode: 'invalid_mode',
    chimePreset: 'unknown_chime',
    rate: 5,
    pitch: 0.1,
    volume: -3,
    playOnLogout: true
  });
  assert.equal(normalized.mode, 'tts');
  assert.equal(normalized.chimePreset, 'royal_chime');
  assert.equal(normalized.rate, 1.35);
  assert.equal(normalized.pitch, 0.7);
  assert.equal(normalized.volume, 0.1);
  assert.equal(normalized.playOnLogout, true);
});

test('saveVoiceConfig persists under settings:voice_config and loadVoiceConfig restores it', () => {
  const { mod, storage } = loadVoiceModule();
  mod.saveVoiceConfig({
    mode: 'chime',
    chimePreset: 'signature_chime',
    volume: 0.65,
    customTextAr: 'مرحباً يا {name}'
  });
  assert.equal(storage.has(mod.VOICE_STORAGE_KEY), true);
  assert.equal(mod.VOICE_STORAGE_KEY.startsWith('settings:'), true);

  const loaded = mod.loadVoiceConfig();
  assert.equal(loaded.mode, 'chime');
  assert.equal(loaded.chimePreset, 'signature_chime');
  assert.equal(loaded.volume, 0.65);
  assert.equal(loaded.customTextAr, 'مرحباً يا {name}');
});

test('formatGreetingText replaces user name placeholders and uses default fallback', () => {
  const { mod } = loadVoiceModule();
  assert.equal(mod.formatGreetingText('أهلاً بك يا {name} في المعرض {name}', 'سالم'), 'أهلاً بك يا سالم في المعرض سالم');
  assert.equal(mod.formatGreetingText('مرحباً {name}', '  '), 'مرحباً المدير العام');
});

test('playVoiceSound never uses device speech: Gemini failure falls back to chime, not speechSynthesis', async () => {
  const voices = [{ voiceURI: 'ar-bh-1', name: 'Bahrain Voice', lang: 'ar-BH' }];
  const { mod, spoken, speechSynthesis } = loadVoiceModule({ voices });
  const cfg = mod.normalizeVoiceConfig({
    mode: 'tts',
    customTextAr: 'أهلاً يا {name}',
    voiceURI: 'ar-bh-1',
    rate: 1.1,
    pitch: 0.9,
    volume: 0.8
  });
  let started = false;
  let ended = false;
  mod.playVoiceSound({
    config: cfg,
    userName: 'أحمد',
    language: 'ar',
    onStart: () => { started = true; },
    onEnd: () => { ended = true; }
  });
  // Gemini is unreachable inside this sandbox, so playback must settle on the chime path.
  await new Promise(r => setTimeout(r, 50));
  assert.equal(spoken.length, 0);
  assert.equal(started, false);
  assert.equal(ended, true);
  assert.equal(speechSynthesis.cancelCalls >= 1, true);
});

test('per-user voice preferences stay isolated and speakAssistantReply never touches device speech', async () => {
  const voices = [
    { voiceURI: 'ar-eg-female', name: 'Microsoft Hoda - Arabic (Egypt)', lang: 'ar-EG' },
    { voiceURI: 'ar-eg-male', name: 'Microsoft Shakir Online (Natural) - Arabic (Egypt)', lang: 'ar-EG' },
    { voiceURI: 'ar-bh-male', name: 'Microsoft Hamed Online (Natural) - Arabic (Saudi)', lang: 'ar-SA' }
  ];
  const { mod, storage, spoken } = loadVoiceModule({ voices });

  mod.saveVoiceConfig({ voiceGender: 'male', voiceDialect: 'ar-EG', rate: 0.9 }, 'user-ali');
  mod.saveVoiceConfig({ voiceGender: 'male', voiceDialect: 'ar-Gulf', rate: 1.05 }, 'user-sara');

  assert.equal(storage.has(mod.getVoiceStorageKey('user-ali')), true);
  assert.equal(mod.loadVoiceConfig('user-ali').voiceDialect, 'ar-EG');
  assert.equal(mod.loadVoiceConfig('user-sara').voiceDialect, 'ar-Gulf');

  let errored = false;
  let ended = false;
  mod.speakAssistantReply('مبيعات اليوم 200 دينار', {
    userId: 'user-ali',
    language: 'ar',
    onError: () => { errored = true; },
    onEnd: () => { ended = true; }
  });
  await new Promise(r => setTimeout(r, 50));
  assert.equal(spoken.length, 0);
  assert.equal(errored, true);
  assert.equal(ended, true);
});
