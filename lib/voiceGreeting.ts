export type VoiceSoundMode = 'tts' | 'chime' | 'custom_audio';
export type ChimePresetId = 'royal_chime' | 'gentle_bell' | 'signature_chime' | 'crystal_drop' | 'pos_chime';
export type VoiceGenderPreference = 'auto' | 'male' | 'female';
export type VoiceDialectPreference = 'all' | 'ar-EG' | 'ar-Gulf' | 'ar';

export interface VoiceConfig {
  mode: VoiceSoundMode;
  presetId: string;
  customTextAr: string;
  customTextEn: string;
  voiceURI: string;
  voiceGender: VoiceGenderPreference;
  voiceDialect: VoiceDialectPreference;
  rate: number;
  pitch: number;
  volume: number;
  chimePreset: ChimePresetId;
  customAudioDataUrl: string;
  customAudioName: string;
  playOnLogout: boolean;
  logoutChimePreset: ChimePresetId;
  logoutTextAr: string;
  logoutTextEn: string;
}

export interface VoiceTextPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  textAr: string;
  textEn: string;
}

interface ChimeNote {
  freq: number;
  delay: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
}

export interface ChimePresetMeta {
  id: ChimePresetId;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  notes: ChimeNote[];
}

export const VOICE_STORAGE_KEY = 'settings:voice_config';
export const MAX_CUSTOM_AUDIO_BYTES = 450 * 1024; // 450 KB safe for SQLite & localStorage

export const VOICE_TEXT_PRESETS: VoiceTextPreset[] = [
  {
    id: 'default',
    labelAr: 'الترحيب التجاري المعتاد',
    labelEn: 'Standard Business Blessing',
    textAr: 'أهلاً بك يا {name}، تم تسجيل الدخول بنجاح. بارك الله في تجارتكم.',
    textEn: 'Welcome back {name}, signed in successfully. Wishing you great sales.'
  },
  {
    id: 'basmala',
    labelAr: 'بسم الله والرزق الطيب',
    labelEn: 'Bismillah & Prosperity',
    textAr: 'بسم الله الرحمن الرحيم، أهلاً بك يا {name}. نسأل الله لكم التوفيق والبركة في الرزق.',
    textEn: 'Bismillah, welcome {name}. Wishing you a blessed and productive day.'
  },
  {
    id: 'short',
    labelAr: 'تحية سريعة ومختصرة',
    labelEn: 'Short & Crisp Greeting',
    textAr: 'مرحباً بك في متجرنا يا {name}.',
    textEn: 'Welcome to Your Company, {name}.'
  },
  {
    id: 'showroom',
    labelAr: 'جاهزية المعرض والمبيعات',
    labelEn: 'Showroom Ready Greeting',
    textAr: 'أهلاً بك يا {name}، أنظمة المعرض جاهزة لاستقبال العملاء والمبيعات.',
    textEn: 'Hello {name}, showroom systems are online and ready for sales.'
  }
];

export const CHIME_PRESETS: ChimePresetMeta[] = [
  {
    id: 'royal_chime',
    labelAr: 'نغمة ملكية ترحيبية',
    labelEn: 'Royal Welcome Arpeggio',
    descAr: 'نغمة صاعدة هادئة ودافئة مناسبة لافتتاح النظام',
    descEn: 'Warm ascending chord suitable for opening the system',
    notes: [
      { freq: 523.25, delay: 0, duration: 0.24, type: 'triangle', gain: 0.2 },
      { freq: 659.25, delay: 0.11, duration: 0.24, type: 'triangle', gain: 0.2 },
      { freq: 783.99, delay: 0.22, duration: 0.28, type: 'triangle', gain: 0.22 },
      { freq: 1046.5, delay: 0.34, duration: 0.45, type: 'sine', gain: 0.24 }
    ]
  },
  {
    id: 'gentle_bell',
    labelAr: 'جرس ناعم وهادئ',
    labelEn: 'Soft Double Bell',
    descAr: 'رنين ناعم مريح للأذن دون إطالة',
    descEn: 'Gentle soothing two-tone bell without lengthy playback',
    notes: [
      { freq: 783.99, delay: 0, duration: 0.28, type: 'sine', gain: 0.22 },
      { freq: 1174.66, delay: 0.14, duration: 0.42, type: 'sine', gain: 0.2 }
    ]
  },
  {
    id: 'signature_chime',
    labelAr: 'نغمة متجرنا الرسمية',
    labelEn: 'Your Company Signature',
    descAr: 'ثلاثية صوتية فخمة تعكس هوية المعرض',
    descEn: 'Executive three-note chord representing showroom identity',
    notes: [
      { freq: 587.33, delay: 0, duration: 0.2, type: 'sine', gain: 0.18 },
      { freq: 739.99, delay: 0.1, duration: 0.22, type: 'sine', gain: 0.2 },
      { freq: 880.0, delay: 0.2, duration: 0.24, type: 'triangle', gain: 0.22 },
      { freq: 1174.66, delay: 0.32, duration: 0.45, type: 'sine', gain: 0.22 }
    ]
  },
  {
    id: 'crystal_drop',
    labelAr: 'نغمة كريستال نقية',
    labelEn: 'Pure Crystal Drop',
    descAr: 'صوت كريستالي سريع وخفيف جداً',
    descEn: 'Light and crisp high-clarity crystalline ding',
    notes: [
      { freq: 880.0, delay: 0, duration: 0.16, type: 'sine', gain: 0.18 },
      { freq: 1318.51, delay: 0.09, duration: 0.36, type: 'sine', gain: 0.22 }
    ]
  },
  {
    id: 'pos_chime',
    labelAr: 'نغمة كاشير مختصرة',
    labelEn: 'Quick Desk Chime',
    descAr: 'إشارة صوتية قصيرة جداً لتأكيد الدخول',
    descEn: 'Ultra-short confirmation chime on login',
    notes: [
      { freq: 659.25, delay: 0, duration: 0.14, type: 'triangle', gain: 0.18 },
      { freq: 987.77, delay: 0.08, duration: 0.24, type: 'sine', gain: 0.2 }
    ]
  }
];

export const DEFAULT_VOICE_CONFIG: VoiceConfig = {
  mode: 'tts',
  presetId: 'default',
  customTextAr: VOICE_TEXT_PRESETS[0].textAr,
  customTextEn: VOICE_TEXT_PRESETS[0].textEn,
  voiceURI: '',
  voiceGender: 'auto',
  voiceDialect: 'all',
  rate: 0.92,
  pitch: 0.96,
  volume: 1.0,
  chimePreset: 'royal_chime',
  customAudioDataUrl: '',
  customAudioName: '',
  playOnLogout: false,
  logoutChimePreset: 'gentle_bell',
  logoutTextAr: 'استودعكم الله، تم قفل الجلسة بنجاح.',
  logoutTextEn: 'Goodbye, session locked safely.'
};

export const getVoiceStorageKey = (userId?: string | null): string => {
  const cleanId = String(userId || '').trim();
  return cleanId ? `${VOICE_STORAGE_KEY}:user_${cleanId}` : VOICE_STORAGE_KEY;
};

const clampNumber = (val: unknown, min: number, max: number, fallback: number): number => {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
};

export const normalizeVoiceConfig = (raw?: Partial<VoiceConfig> | null): VoiceConfig => {
  const validModes: VoiceSoundMode[] = ['tts', 'chime', 'custom_audio'];
  const validGenders: VoiceGenderPreference[] = ['auto', 'male', 'female'];
  const validDialects: VoiceDialectPreference[] = ['all', 'ar-EG', 'ar-Gulf', 'ar'];
  const mode = raw?.mode && validModes.includes(raw.mode) ? raw.mode : DEFAULT_VOICE_CONFIG.mode;
  const voiceGender = raw?.voiceGender && validGenders.includes(raw.voiceGender)
    ? raw.voiceGender
    : DEFAULT_VOICE_CONFIG.voiceGender;
  const voiceDialect = raw?.voiceDialect && validDialects.includes(raw.voiceDialect)
    ? raw.voiceDialect
    : DEFAULT_VOICE_CONFIG.voiceDialect;
  const chimeExists = CHIME_PRESETS.some(p => p.id === raw?.chimePreset);
  const logoutChimeExists = CHIME_PRESETS.some(p => p.id === raw?.logoutChimePreset);

  return {
    mode,
    presetId: typeof raw?.presetId === 'string' && raw.presetId ? raw.presetId : DEFAULT_VOICE_CONFIG.presetId,
    customTextAr: typeof raw?.customTextAr === 'string' && raw.customTextAr.trim() ? raw.customTextAr : DEFAULT_VOICE_CONFIG.customTextAr,
    customTextEn: typeof raw?.customTextEn === 'string' && raw.customTextEn.trim() ? raw.customTextEn : DEFAULT_VOICE_CONFIG.customTextEn,
    voiceURI: typeof raw?.voiceURI === 'string' ? raw.voiceURI : '',
    voiceGender,
    voiceDialect,
    rate: clampNumber(raw?.rate, 0.65, 1.35, DEFAULT_VOICE_CONFIG.rate),
    pitch: clampNumber(raw?.pitch, 0.7, 1.35, DEFAULT_VOICE_CONFIG.pitch),
    volume: clampNumber(raw?.volume, 0.1, 1.0, DEFAULT_VOICE_CONFIG.volume),
    chimePreset: chimeExists ? (raw!.chimePreset as ChimePresetId) : DEFAULT_VOICE_CONFIG.chimePreset,
    customAudioDataUrl: typeof raw?.customAudioDataUrl === 'string' ? raw.customAudioDataUrl : '',
    customAudioName: typeof raw?.customAudioName === 'string' ? raw.customAudioName : '',
    playOnLogout: Boolean(raw?.playOnLogout),
    logoutChimePreset: logoutChimeExists ? (raw!.logoutChimePreset as ChimePresetId) : DEFAULT_VOICE_CONFIG.logoutChimePreset,
    logoutTextAr: typeof raw?.logoutTextAr === 'string' && raw.logoutTextAr.trim() ? raw.logoutTextAr : DEFAULT_VOICE_CONFIG.logoutTextAr,
    logoutTextEn: typeof raw?.logoutTextEn === 'string' && raw.logoutTextEn.trim() ? raw.logoutTextEn : DEFAULT_VOICE_CONFIG.logoutTextEn
  };
};

export const loadVoiceConfig = (userId?: string | null): VoiceConfig => {
  if (typeof window === 'undefined') return DEFAULT_VOICE_CONFIG;
  try {
    const scopedRaw = userId ? localStorage.getItem(getVoiceStorageKey(userId)) : null;
    const raw = scopedRaw || localStorage.getItem(VOICE_STORAGE_KEY);
    if (!raw) return DEFAULT_VOICE_CONFIG;
    return normalizeVoiceConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_VOICE_CONFIG;
  }
};

export const saveVoiceConfig = (partial: Partial<VoiceConfig>, userId?: string | null): VoiceConfig => {
  const merged = normalizeVoiceConfig({ ...loadVoiceConfig(userId), ...partial });
  if (typeof window !== 'undefined') {
    try {
      const payload = JSON.stringify(merged);
      localStorage.setItem(getVoiceStorageKey(userId), payload);
      if (!userId) {
        localStorage.setItem(VOICE_STORAGE_KEY, payload);
      }
    } catch {
      // Ignore quota exceeded if user tries an oversized payload
    }
  }
  return merged;
};

export const formatGreetingText = (template: string, userName?: string | null): string => {
  const cleanName = (userName || '').trim() || 'المدير العام';
  return template.replace(/\{name\}/g, cleanName);
};

let activeAudioEl: HTMLAudioElement | null = null;
let activeTimer: ReturnType<typeof setTimeout> | null = null;
let chimeCtx: AudioContext | null = null;

export const stopVoiceSound = () => {
  if (activeTimer) {
    clearTimeout(activeTimer);
    activeTimer = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {}
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
};

export const playChimePreset = (
  presetId: ChimePresetId,
  volume = 1.0,
  onStart?: () => void,
  onEnd?: () => void
) => {
  if (typeof window === 'undefined') {
    onEnd?.();
    return;
  }
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) {
      onEnd?.();
      return;
    }
    if (!chimeCtx) chimeCtx = new AudioContextClass();
    if (chimeCtx.state === 'suspended') {
      chimeCtx.resume().catch(() => {});
    }

    const preset = CHIME_PRESETS.find(p => p.id === presetId) || CHIME_PRESETS[0];
    const scaledVol = clampNumber(volume, 0.1, 1.0, 1.0);
    onStart?.();

    let maxDurationMs = 200;
    const baseTime = chimeCtx.currentTime;

    for (const note of preset.notes) {
      const osc = chimeCtx.createOscillator();
      const gain = chimeCtx.createGain();
      osc.type = note.type || 'sine';
      osc.frequency.setValueAtTime(note.freq, baseTime + note.delay);
      const peakGain = clampNumber((note.gain ?? 0.2) * scaledVol, 0.01, 0.5, 0.15);
      gain.gain.setValueAtTime(0.001, baseTime + note.delay);
      gain.gain.linearRampToValueAtTime(peakGain, baseTime + note.delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, baseTime + note.delay + note.duration);

      osc.connect(gain);
      gain.connect(chimeCtx.destination);
      osc.start(baseTime + note.delay);
      osc.stop(baseTime + note.delay + note.duration + 0.02);
      maxDurationMs = Math.max(maxDurationMs, (note.delay + note.duration) * 1000 + 80);
    }

    activeTimer = setTimeout(() => {
      activeTimer = null;
      onEnd?.();
    }, maxDurationMs);
  } catch {
    onEnd?.();
  }
};

export interface PlayVoiceSoundOptions {
  config: VoiceConfig;
  userName?: string | null;
  language?: 'ar' | 'en';
  textOverride?: string;
  modeOverride?: VoiceSoundMode;
  chimeOverride?: ChimePresetId;
  onStart?: () => void;
  onEnd?: () => void;
}

export const playVoiceSound = ({
  config,
  userName,
  language = 'ar',
  textOverride,
  modeOverride,
  chimeOverride,
  onStart,
  onEnd
}: PlayVoiceSoundOptions) => {
  if (typeof window === 'undefined') {
    onEnd?.();
    return;
  }

  stopVoiceSound();
  const effectiveMode = modeOverride ?? config.mode;
  const vol = clampNumber(config.volume, 0.1, 1.0, 1.0);

  if (effectiveMode === 'custom_audio' && config.customAudioDataUrl) {
    try {
      const audio = new Audio(config.customAudioDataUrl);
      audio.volume = vol;
      activeAudioEl = audio;
      audio.onended = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        onEnd?.();
      };
      audio.onerror = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        playChimePreset(config.chimePreset, vol, undefined, onEnd);
      };
      onStart?.();
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (activeAudioEl === audio) activeAudioEl = null;
          onEnd?.();
        });
      }
      return;
    } catch {
      onEnd?.();
      return;
    }
  }

  if (effectiveMode === 'chime' || (effectiveMode === 'custom_audio' && !config.customAudioDataUrl)) {
    playChimePreset(chimeOverride ?? config.chimePreset, vol, onStart, onEnd);
    return;
  }

  // Spoken prompts use the Gemini voice only: no device/Microsoft voice anywhere.
  const template = textOverride ?? (language === 'ar' ? config.customTextAr : config.customTextEn);
  const message = formatGreetingText(template, userName).trim();
  if (!message) {
    onEnd?.();
    return;
  }
  void speakWithGemini(message.slice(0, 500), vol, onStart, onEnd).then(ok => {
    if (!ok) {
      // Gemini unreachable (offline etc.): play the configured chime instead of any device voice.
      playChimePreset(chimeOverride ?? config.chimePreset, vol, onStart, onEnd);
    }
  });
};

export const playLogoutSound = (config: VoiceConfig, language: 'ar' | 'en' = 'ar') => {
  if (!config.playOnLogout) return;
  if (config.mode === 'tts') {
    const template = language === 'ar' ? config.logoutTextAr : config.logoutTextEn;
    playVoiceSound({
      config,
      language,
      textOverride: template,
      modeOverride: 'tts'
    });
    return;
  }
  playChimePreset(config.logoutChimePreset, config.volume);
};

/**
 * Unified Assistant TTS playback synchronized with per-user & device voice preferences.
 */
/** Copilot reply voice: Gemini only (male, Algieba). No device/Microsoft voice. */
const geminiAudioCache = new Map<string, string>();
const speakWithGemini = async (text: string, volume = 1, onStart?: () => void, onEnd?: () => void): Promise<boolean> => {
  try {
    let url = geminiAudioCache.get(text);
    if (!url) {
      const { supabaseStaffAuth, aiChatUrl } = await import('../src/supabaseStaffAuth');
      void supabaseStaffAuth;
      const { getStaffAccessToken } = await import('./staffToken');
      const accessToken = await getStaffAccessToken();
      if (!accessToken) return false;
      const cfg = aiChatUrl();
      const res = await fetch(cfg.url, {
        method: 'POST',
        headers: { apikey: cfg.apiKey, Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'tts', text, voice: 'Algieba', ttsModel: 'gemini-3.8-flash-lite-tts' }),
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok || !/audio/.test(res.headers.get('content-type') || '')) return false;
      url = URL.createObjectURL(await res.blob());
      geminiAudioCache.set(text, url);
      if (geminiAudioCache.size > 12) { const k = geminiAudioCache.keys().next().value as string; URL.revokeObjectURL(geminiAudioCache.get(k)!); geminiAudioCache.delete(k); }
    }
    stopVoiceSound();
    const a = new Audio(url);
    a.volume = clampNumber(volume, 0.1, 1.0, 1.0);
    activeAudioEl = a;
    a.onplay = () => onStart?.();
    a.onended = () => { if (activeAudioEl === a) activeAudioEl = null; onEnd?.(); };
    a.onerror = () => { if (activeAudioEl === a) activeAudioEl = null; onEnd?.(); };
    await a.play();
    return true;
  } catch { return false; }
};

export const speakAssistantReply = (
  rawText: string,
  options: {
    userId?: string | null;
    language?: 'ar' | 'en';
    configOverride?: VoiceConfig;
    volume?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (message: string) => void;
  } = {}
) => {
  const { language = 'ar', volume = 1, onStart, onEnd, onError } = options;
  const plain = String(rawText || '')
    .replace(/[*#_`📊⚠️🏆🚚💡🧾🔒✨]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain || language !== 'ar') {
    onEnd?.();
    return;
  }
  void speakWithGemini(plain.slice(0, 500), volume, onStart, onEnd).then(ok => {
    if (!ok) {
      onError?.('تعذر تشغيل الصوت (Gemini). تأكد من الاتصال وحاول مرة ثانية، والرد النصي ظاهر.');
      onEnd?.();
    }
  });
};
