// Holy Quran radio for the staff app (web and desktop). One audio element lives at module level, so playback
// continues while the user moves between screens. Streams are the public live radios published by mp3quran.net.
export interface QuranChannel { id: string; name: string; url: string; desktopOnly?: boolean }
const B = 'https://backup.qurango.net/radio/';
const ALL_CHANNELS: QuranChannel[] = [
  { id: 'mix', name: 'متنوعة لمختلف القراء', url: B + 'mix' },
  { id: 'saudi', name: 'إذاعة القرآن الكريم - السعودية', url: 'https://stream.radiojar.com/0tpy1h0kxtzuv', desktopOnly: true },
  { id: 'alafasi', name: 'مشاري العفاسي', url: B + 'mishary_alafasi' },
  { id: 'maher', name: 'ماهر المعيقلي', url: B + 'maher' },
  { id: 'sudais', name: 'عبدالرحمن السديس', url: B + 'abdulrahman_alsudaes' },
  { id: 'shuraim', name: 'سعود الشريم', url: B + 'saud_alshuraim' },
  { id: 'ghamdi', name: 'سعد الغامدي', url: B + 'saad_alghamdi' },
  { id: 'dosari', name: 'ياسر الدوسري', url: B + 'yasser_aldosari' },
  { id: 'qahtani', name: 'خالد القحطاني', url: B + 'khaled_alqahtani' },
  { id: 'hazza', name: 'هزاع البلوشي', url: B + 'hazza' },
  { id: 'ajmi', name: 'أحمد العجمي', url: B + 'ahmad_alajmy' },
  { id: 'qatami', name: 'ناصر القطامي', url: B + 'nasser_alqatami' },
  { id: 'hani', name: 'هاني الرفاعي', url: B + 'hani_arrifai' },
  { id: 'basit', name: 'عبدالباسط عبدالصمد', url: B + 'abdulbasit_abdulsamad' },
  { id: 'husary', name: 'محمود خليل الحصري', url: B + 'mahmoud_khalil_alhussary' },
  { id: 'minshawi', name: 'محمد صديق المنشاوي', url: B + 'mohammed_siddiq_alminshawi' },
];
// The Saudi stream redirects to plain http, which browsers block on an https page, so it is desktop-app only.
export const QURAN_CHANNELS: QuranChannel[] = ALL_CHANNELS.filter(c => !c.desktopOnly || (typeof window !== 'undefined' && Boolean((window as any).omsDesktop)));

export type RadioState = 'idle' | 'loading' | 'playing' | 'error';
interface Snapshot { channelId: string; volume: number; state: RadioState }
const CH_KEY = 'mh_quran_radio_channel';
const VOL_KEY = 'mh_quran_radio_volume';
const listeners = new Set<() => void>();
let audio: HTMLAudioElement | null = null;
let retried = 0;

const read = (): Snapshot => {
  let channelId = QURAN_CHANNELS[0].id; let volume = 0.4;
  try {
    const c = localStorage.getItem(CH_KEY); if (c && QURAN_CHANNELS.some(x => x.id === c)) channelId = c;
    const v = Number(localStorage.getItem(VOL_KEY)); if (v > 0 && v <= 1) volume = v;
  } catch {}
  return { channelId, volume, state: 'idle' };
};
let snap: Snapshot = read();
const emit = () => listeners.forEach(l => l());
const set = (p: Partial<Snapshot>) => { snap = { ...snap, ...p }; emit(); };

/** Staff app (web and desktop). The public storefront never mounts the widget. */
export const isQuranRadioAvailable = () => typeof window !== 'undefined';
export const subscribeQuranRadio = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const getQuranRadioSnapshot = () => snap;

const ensure = () => {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = 'none';
  audio.volume = snap.volume;
  audio.onplaying = () => set({ state: 'playing' });
  audio.onwaiting = () => set({ state: 'loading' });
  audio.onerror = () => {
    // The public stream servers sometimes answer 500 for a moment: retry once before showing an error.
    if (retried < 1 && snap.state !== 'idle') { retried++; set({ state: 'loading' }); setTimeout(() => { if (snap.state === 'loading') void playQuranRadio(true); }, 1500); return; }
    set({ state: 'error' });
  };
  audio.onpause = () => { if (snap.state !== 'error') set({ state: 'idle' }); };
  return audio;
};
export const playQuranRadio = async (isRetry = false) => {
  if (!isRetry) retried = 0;
  const a = ensure();
  const ch = QURAN_CHANNELS.find(c => c.id === snap.channelId) || QURAN_CHANNELS[0];
  set({ state: 'loading' });
  // Live stream: always reload so "play" resumes live instead of the old buffer.
  a.src = ch.url + (ch.url.includes('?') ? '&' : '?') + 't=' + Date.now();
  a.volume = snap.volume;
  try { await a.play(); } catch { if (!isRetry && retried < 1) return; set({ state: 'error' }); }
};
export const stopQuranRadio = () => {
  if (!audio) return;
  audio.pause(); audio.removeAttribute('src'); audio.load();
  set({ state: 'idle' });
};
export const setQuranChannel = (id: string) => {
  try { localStorage.setItem(CH_KEY, id); } catch {}
  const wasOn = snap.state === 'playing' || snap.state === 'loading';
  set({ channelId: id });
  if (wasOn) void playQuranRadio();
};
export const setQuranVolume = (v: number) => {
  const vol = Math.min(1, Math.max(0.05, v));
  try { localStorage.setItem(VOL_KEY, String(vol)); } catch {}
  if (audio) audio.volume = vol;
  set({ volume: vol });
};
