import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Play,
  Square,
  Music,
  Mic,
  Upload,
  Trash2,
  RotateCcw,
  CheckCircle2,
  MessageSquareQuote,
  Sparkles,
  LogIn,
  LogOut,
  AlertCircle
} from 'lucide-react';
import { useTranslation } from '../../contexts/LanguageContext';
import { useSettings } from '../../contexts/SettingsContext';
import { useAppContext } from '../../contexts/AppContext';
import {
  CHIME_PRESETS,
  ChimePresetId,
  MAX_CUSTOM_AUDIO_BYTES,
  VOICE_TEXT_PRESETS,
  VoiceConfig,
  VoiceSoundMode,
  formatGreetingText,
  playChimePreset,
  playVoiceSound,
  speakAssistantReply,
  stopVoiceSound
} from '../../lib/voiceGreeting';

const VoiceAudioSettingsTab: React.FC = () => {
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const { currentUser } = useAppContext();
  const {
    voiceGreetingEnabled,
    updateVoiceGreetingEnabled,
    voiceConfig,
    updateVoiceConfig,
    resetVoiceConfig
  } = useSettings();

  const saveVoicePartial = (partial: Partial<VoiceConfig>) => {
    updateVoiceConfig(partial, currentUser?.id);
  };

  const [isPlayingTest, setIsPlayingTest] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [saveNotice, setSaveNotice] = useState('');
  const audioInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      stopVoiceSound();
    };
  }, []);

  const flashNotice = (msg: string) => {
    setSaveNotice(msg);
    setTimeout(() => setSaveNotice(''), 2500);
  };

  const handleTestPlayback = (overrideMode?: VoiceSoundMode, overrideChime?: ChimePresetId) => {
    setUploadError('');
    playVoiceSound({
      config: voiceConfig,
      userName: currentUser?.name || 'المدير العام',
      language: isAr ? 'ar' : 'en',
      modeOverride: overrideMode,
      chimeOverride: overrideChime,
      onStart: () => setIsPlayingTest(true),
      onEnd: () => setIsPlayingTest(false)
    });
  };

  const handleStopPlayback = () => {
    stopVoiceSound();
    setIsPlayingTest(false);
  };

  const handleTestAssistantSample = () => {
    setUploadError('');
    speakAssistantReply(
      isAr
        ? `أهلاً بك يا ${currentUser?.name || 'المدير العام'}، هذا نموذج هادئ وواضح لصوت المساعد الذكي في نظام متجرنا.`
        : `Hello ${currentUser?.name || 'Manager'}, this is a calm, clear voice preview for the Your Company assistant.`,
      {
        language: isAr ? 'ar' : 'en',
        configOverride: voiceConfig,
        onStart: () => setIsPlayingTest(true),
        onEnd: () => setIsPlayingTest(false)
      }
    );
  };

  const handleSelectTextPreset = (presetId: string) => {
    const preset = VOICE_TEXT_PRESETS.find(p => p.id === presetId);
    if (!preset) return;
    saveVoicePartial({
      presetId: preset.id,
      customTextAr: preset.textAr,
      customTextEn: preset.textEn,
      mode: 'tts'
    });
    flashNotice(isAr ? 'تم اختيار عبارة الترحيب' : 'Greeting preset applied');
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_CUSTOM_AUDIO_BYTES) {
      setUploadError(
        isAr
          ? `حجم الملف (${Math.round(file.size / 1024)} ك.ب) يتجاوز الحد المسموح (${Math.round(MAX_CUSTOM_AUDIO_BYTES / 1024)} ك.ب) للحفظ الفوري. يرجى اختيار ملف صوتي أقصر.`
          : `File size (${Math.round(file.size / 1024)} KB) exceeds the ${Math.round(MAX_CUSTOM_AUDIO_BYTES / 1024)} KB storage limit.`
      );
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result.startsWith('data:audio/')) {
        setUploadError(isAr ? 'يرجى اختيار ملف صوتي صالح (MP3 / WAV / OGG).' : 'Please select a valid audio file (MP3 / WAV / OGG).');
        return;
      }
      saveVoicePartial({
        mode: 'custom_audio',
        customAudioDataUrl: result,
        customAudioName: file.name
      });
      flashNotice(isAr ? 'تم رفع الملف الصوتي وحفظه' : 'Custom audio saved');
    };
    reader.onerror = () => {
      setUploadError(isAr ? 'تعذر قراءة الملف الصوتي.' : 'Failed to read audio file.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const formattedPreview = formatGreetingText(
    isAr ? voiceConfig.customTextAr : voiceConfig.customTextEn,
    currentUser?.name || (isAr ? 'المدير العام' : 'General Manager')
  );

  const modeCards: Array<{
    id: VoiceSoundMode;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    icon: React.ReactElement;
  }> = [
    {
      id: 'tts',
      titleAr: 'نطق صوتي مخصص',
      titleEn: 'Custom Spoken Voice',
      descAr: 'تحية بالاسم مع اختيار صوت النظام والعبارة والسرعة',
      descEn: 'Spoken greeting with selectable system voice, script, and speed',
      icon: <Mic className="w-5 h-5" />
    },
    {
      id: 'chime',
      titleAr: 'نغمة ترحيب هادئة',
      titleEn: 'Musical Chime (No Speech)',
      descAr: 'نغمة موسيقية أنيقة عند التشغيل والدخول بدون كلام',
      descEn: 'Elegant soft musical chime without spoken voice',
      icon: <Music className="w-5 h-5" />
    },
    {
      id: 'custom_audio',
      titleAr: 'ملف صوتي من جهازك',
      titleEn: 'Custom Audio File',
      descAr: 'رفع مقطع صوتي MP3 أو WAV خاص بمعرض متجرنا',
      descEn: 'Upload your own MP3 or WAV sound clip',
      icon: <Upload className="w-5 h-5" />
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-2xl p-5 sm:p-6 border border-emerald-500/30 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 rounded-2xl shrink-0">
            <Volume2 className="w-7 h-7" />
          </div>
          <div>
            <h4 className="text-lg sm:text-xl font-black text-white">
              {isAr ? 'إدارة الصوتيات ونغمة الدخول والتشغيل' : 'Startup Voice & Audio Settings'}
            </h4>
            <p className="text-xs text-slate-300 mt-1">
              {isAr
                ? `غيّر صوت المساعد الذكي ونغمة الدخول بما يتناغم مع إعدادات جهازك • محفوظ لحساب: ${currentUser?.name || 'المدير العام'}`
                : `Customize assistant & startup voice harmonized with device settings • Saved for: ${currentUser?.name || 'Manager'}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => updateVoiceGreetingEnabled(!voiceGreetingEnabled)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border flex items-center gap-2 transition cursor-pointer ${
              voiceGreetingEnabled
                ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50 hover:bg-emerald-500/30'
                : 'bg-rose-500/20 text-rose-200 border-rose-400/50 hover:bg-rose-500/30'
            }`}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${voiceGreetingEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
            {voiceGreetingEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{voiceGreetingEnabled ? (isAr ? 'الصوت مفعّل (اضغط للإيقاف)' : 'Sound Active (Mute)') : (isAr ? 'الصوت متوقف (اضغط للتفعيل)' : 'Sound Muted (Enable)')}</span>
          </button>

          <button
            type="button"
            onClick={isPlayingTest ? handleStopPlayback : () => handleTestPlayback()}
            className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold flex items-center gap-2 transition cursor-pointer"
          >
            {isPlayingTest ? (
              <>
                <Square className="w-3.5 h-3.5 text-rose-400 fill-current" />
                <span>{isAr ? 'إيقاف المعاينة' : 'Stop'}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-amber-300 fill-current" />
                <span>{isAr ? 'تجربة الصوت الآن' : 'Test Sound'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {saveNotice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* Playback Timing & Volume Controls */}
      <div className="bg-card dark:bg-dark-card rounded-2xl border border-border dark:border-dark-border p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border dark:border-dark-border">
          <h5 className="font-bold text-sm text-text-primary dark:text-dark-text-primary flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span>{isAr ? 'متى يعمل الصوت ومستوى الصوت العام' : 'Playback Events & Master Volume'}</span>
          </h5>
          <button
            type="button"
            onClick={() => {
              resetVoiceConfig(currentUser?.id);
              updateVoiceGreetingEnabled(true);
              flashNotice(isAr ? 'تمت استعادة الإعدادات الافتراضية للصوت' : 'Audio defaults restored');
            }}
            className="text-xs font-bold text-text-secondary hover:text-primary flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAr ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex items-start gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-border dark:border-dark-border cursor-pointer hover:border-primary/40 transition">
            <input
              type="checkbox"
              checked={voiceGreetingEnabled}
              onChange={(e) => updateVoiceGreetingEnabled(e.target.checked)}
              className="mt-0.5 w-4 h-4 text-primary rounded cursor-pointer"
            />
            <div>
              <span className="text-xs font-bold text-text-primary dark:text-dark-text-primary flex items-center gap-1.5">
                <LogIn className="w-3.5 h-3.5 text-emerald-500" />
                <span>{isAr ? 'عند فتح البرنامج وتسجيل الدخول' : 'On App Startup & Login'}</span>
              </span>
              <span className="text-[11px] text-text-secondary dark:text-dark-text-secondary block mt-1">
                {isAr ? 'تشغيل الصوت المختار فور الدخول للحساب' : 'Play selected audio upon signing in'}
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-border dark:border-dark-border cursor-pointer hover:border-primary/40 transition">
            <input
              type="checkbox"
              checked={voiceConfig.playOnLogout}
              onChange={(e) => saveVoicePartial({ playOnLogout: e.target.checked })}
              className="mt-0.5 w-4 h-4 text-primary rounded cursor-pointer"
            />
            <div>
              <span className="text-xs font-bold text-text-primary dark:text-dark-text-primary flex items-center gap-1.5">
                <LogOut className="w-3.5 h-3.5 text-amber-500" />
                <span>{isAr ? 'عند قفل الجلسة أو الخروج' : 'On Session Lock / Logout'}</span>
              </span>
              <span className="text-[11px] text-text-secondary dark:text-dark-text-secondary block mt-1">
                {isAr ? 'تشغيل إشارة وداع لطيفة عند القفل بـ PIN' : 'Play soft farewell sound when locking session'}
              </span>
            </div>
          </label>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-border dark:border-dark-border flex flex-col justify-center">
            <div className="flex items-center justify-between text-xs font-bold text-text-primary dark:text-dark-text-primary mb-2">
              <span>{isAr ? 'مستوى الصوت (Volume)' : 'Master Volume'}</span>
              <span className="font-mono text-primary">{Math.round(voiceConfig.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={voiceConfig.volume}
              onChange={(e) => saveVoicePartial({ volume: Number(e.target.value) })}
              className="w-full accent-primary cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Mode Selection Cards */}
      <div className="bg-card dark:bg-dark-card rounded-2xl border border-border dark:border-dark-border p-5 sm:p-6 shadow-sm space-y-5">
        <h5 className="font-bold text-sm text-text-primary dark:text-dark-text-primary">
          {isAr ? 'اختر نوع الصوت المناسب لك' : 'Choose Audio Mode'}
        </h5>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {modeCards.map((card) => {
            const active = voiceConfig.mode === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => saveVoicePartial({ mode: card.id })}
                className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/20 shadow-sm'
                    : 'border-border dark:border-dark-border hover:border-emerald-500/40 bg-slate-50/50 dark:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className={`p-2 rounded-xl ${active ? 'bg-emerald-500 text-white' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                    {card.icon}
                  </div>
                  {active && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                </div>
                <div className="font-bold text-xs text-text-primary dark:text-dark-text-primary">
                  {isAr ? card.titleAr : card.titleEn}
                </div>
                <p className="text-[11px] text-text-secondary dark:text-dark-text-secondary mt-1 leading-relaxed">
                  {isAr ? card.descAr : card.descEn}
                </p>
              </button>
            );
          })}
        </div>

        {/* Mode 1: Spoken Voice (TTS) */}
        {voiceConfig.mode === 'tts' && (
          <div className="pt-4 border-t border-border dark:border-dark-border space-y-5">
            {/* Fixed Gemini voice note + preview */}
            <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-border dark:border-dark-border space-y-3">
              <p className="rounded-xl border border-border dark:border-dark-border px-3 py-2 text-sm font-bold text-text-primary dark:text-slate-100 bg-white dark:bg-slate-900">
                {isAr
                  ? 'صوت Gemini العربي (رجالي، Algieba): ثابت لكل التنبيهات الصوتية والردود، يحتاج إنترنت. عند انقطاع الاتصال تُشغَّل النغمة المختارة بدلاً منه.'
                  : 'Gemini Arabic voice (male, Algieba): fixed for every spoken prompt and reply, needs internet. The selected chime plays when offline.'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestAssistantSample}
                  title={isAr ? 'سماع صوت المساعد الذكي الآن قبل الاعتماد' : 'Preview Assistant Voice'}
                  className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isAr ? 'سماع الصوت' : 'Preview'}</span>
                </button>
                <p className="text-[11px] text-text-secondary dark:text-dark-text-secondary">
                  {isAr
                    ? 'لم يعد النظام يستخدم أصوات الجهاز أو المتصفح (مثل أصوات Microsoft) في أي تنبيه صوتي.'
                    : 'The app no longer uses device or browser voices (such as Microsoft voices) for any spoken prompt.'}
                </p>
              </div>
            </div>

            {/* Quick Greeting Script Presets */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary">
                {isAr ? 'قوالب عبارات جاهزة (اضغط للاختيار الفوري):' : 'Ready Greeting Presets:'}
              </label>
              <div className="flex flex-wrap gap-2">
                {VOICE_TEXT_PRESETS.map((preset) => {
                  const selected = voiceConfig.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectTextPreset(preset.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800/60 text-text-primary dark:text-slate-200 border-border dark:border-dark-border hover:border-emerald-500/50'
                      }`}
                    >
                      {isAr ? preset.labelAr : preset.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Greeting Text */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-text-secondary dark:text-dark-text-secondary flex items-center gap-1.5">
                  <MessageSquareQuote className="w-4 h-4 text-emerald-500" />
                  <span>{isAr ? 'نص الترحيب عند الدخول (يمكنك تعديله بحرية):' : 'Custom Login Greeting Script:'}</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const current = isAr ? voiceConfig.customTextAr : voiceConfig.customTextEn;
                    const updated = current.includes('{name}') ? current : `${current} {name}`;
                    updateVoiceConfig(
                      isAr
                        ? { presetId: 'custom', customTextAr: updated }
                        : { presetId: 'custom', customTextEn: updated }
                    );
                  }}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
                >
                  + {'{name}'} ({isAr ? 'إدراج اسم المستخدم' : 'Insert User Name'})
                </button>
              </div>
              <textarea
                rows={2}
                value={isAr ? voiceConfig.customTextAr : voiceConfig.customTextEn}
                onChange={(e) =>
                  saveVoicePartial(
                    isAr
                      ? { presetId: 'custom', customTextAr: e.target.value }
                      : { presetId: 'custom', customTextEn: e.target.value }
                  )
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-background dark:bg-dark-background border border-border dark:border-dark-border text-xs text-text-primary dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                {isAr ? 'المعاينة الفعلية: ' : 'Live preview: '} «{formattedPreview}»
              </p>
            </div>

            {voiceConfig.playOnLogout && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-text-secondary dark:text-dark-text-secondary">
                  {isAr ? 'نص رسالة قفل الجلسة / الخروج:' : 'Session Lock / Logout Phrase:'}
                </label>
                <input
                  type="text"
                  value={isAr ? voiceConfig.logoutTextAr : voiceConfig.logoutTextEn}
                  onChange={(e) =>
                    saveVoicePartial(
                      isAr ? { logoutTextAr: e.target.value } : { logoutTextEn: e.target.value }
                    )
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-background dark:bg-dark-background border border-border dark:border-dark-border text-xs text-text-primary dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            )}
          </div>
        )}

        {/* Mode 2: Musical Chimes */}
        {voiceConfig.mode === 'chime' && (
          <div className="pt-4 border-t border-border dark:border-dark-border space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-text-secondary dark:text-dark-text-secondary">
                {isAr ? 'اختر النغمة المناسبة واضغط للمعاينة المباشرة:' : 'Select a musical chime to activate & preview:'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {CHIME_PRESETS.map((chime) => {
                const selected = voiceConfig.chimePreset === chime.id;
                return (
                  <button
                    key={chime.id}
                    type="button"
                    onClick={() => {
                      saveVoicePartial({ mode: 'chime', chimePreset: chime.id });
                      playChimePreset(chime.id, voiceConfig.volume, () => setIsPlayingTest(true), () => setIsPlayingTest(false));
                    }}
                    className={`p-3.5 rounded-xl border text-start transition cursor-pointer flex items-start justify-between gap-2 ${
                      selected
                        ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/30'
                        : 'border-border dark:border-dark-border hover:border-emerald-500/40 bg-slate-50/50 dark:bg-slate-800/40'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-text-primary dark:text-dark-text-primary">
                        {isAr ? chime.labelAr : chime.labelEn}
                      </div>
                      <div className="text-[11px] text-text-secondary dark:text-dark-text-secondary mt-0.5">
                        {isAr ? chime.descAr : chime.descEn}
                      </div>
                    </div>
                    <span className={`p-1.5 rounded-lg shrink-0 ${selected ? 'bg-emerald-500 text-white' : 'bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Mode 3: Custom Audio Upload */}
        {voiceConfig.mode === 'custom_audio' && (
          <div className="pt-4 border-t border-border dark:border-dark-border space-y-4">
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/mp3,audio/mpeg,audio/wav,audio/ogg,audio/*"
              onChange={handleAudioUpload}
              className="hidden"
            />

            <div className="p-5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center sm:text-start">
                <div className="text-xs font-bold text-text-primary dark:text-dark-text-primary">
                  {voiceConfig.customAudioName
                    ? `${isAr ? 'الملف المحفوظ حالياً:' : 'Saved clip:'} ${voiceConfig.customAudioName}`
                    : (isAr ? 'اختر ملفاً صوتياً (MP3 / WAV / OGG)' : 'Choose an audio file (MP3 / WAV / OGG)')}
                </div>
                <p className="text-[11px] text-text-secondary dark:text-dark-text-secondary">
                  {isAr
                    ? `يُفضل مقطع قصير (الحد الأقصى ${Math.round(MAX_CUSTOM_AUDIO_BYTES / 1024)} كيلوبايت) ليُحفظ محلياً في جهاز الكاشير والمتصفح.`
                    : `Recommended short clip (max ${Math.round(MAX_CUSTOM_AUDIO_BYTES / 1024)} KB) for instant local persistence.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 transition cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>{voiceConfig.customAudioDataUrl ? (isAr ? 'تغيير الملف' : 'Replace File') : (isAr ? 'رفع ملف صوتي' : 'Upload Audio')}</span>
                </button>

                {voiceConfig.customAudioDataUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => (isPlayingTest ? handleStopPlayback() : handleTestPlayback('custom_audio'))}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {isPlayingTest ? <Square className="w-3.5 h-3.5 text-rose-500 fill-current" /> : <Play className="w-3.5 h-3.5 text-emerald-500 fill-current" />}
                      <span>{isPlayingTest ? (isAr ? 'إيقاف' : 'Stop') : (isAr ? 'تشغيل' : 'Play')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => saveVoicePartial({ customAudioDataUrl: '', customAudioName: '', mode: 'chime' })}
                      className="p-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition cursor-pointer"
                      title={isAr ? 'حذف الملف الصوتي' : 'Remove Custom Audio'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {uploadError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default VoiceAudioSettingsTab;
