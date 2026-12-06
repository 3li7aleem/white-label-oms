import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Play, Square, Volume1, Volume2, ChevronLeft, ChevronRight, } from 'lucide-react';
import {
  QURAN_CHANNELS, isQuranRadioAvailable, subscribeQuranRadio, getQuranRadioSnapshot,
  playQuranRadio, stopQuranRadio, setQuranChannel, setQuranVolume
} from '../lib/quranRadio';

const Equalizer: React.FC<{ active: boolean; className?: string }> = ({ active, className = '' }) => (
  <span className={`inline-flex items-end gap-[2px] h-4 ${className}`} aria-hidden="true">
    {[0, 1, 2, 3].map(i => (
      <span key={i} className={`w-[3px] rounded-full bg-emerald-500 ${active ? 'mh-eq-bar' : ''}`}
        style={{ height: active ? undefined : '30%', animationDelay: `${i * 0.18}s` }} />
    ))}
  </span>
);

/** Quran radio for the desktop app: a small pill in the top bar (all roles) that opens a player card. Never autoplays. */
export const QuranRadioWidget: React.FC = () => {
  const s = useSyncExternalStore(subscribeQuranRadio, getQuranRadioSnapshot);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  if (!isQuranRadioAvailable()) return null;
  const idx = Math.max(0, QURAN_CHANNELS.findIndex(c => c.id === s.channelId));
  const go = (d: number) => setQuranChannel(QURAN_CHANNELS[(idx + d + QURAN_CHANNELS.length) % QURAN_CHANNELS.length].id);
  const on = s.state === 'playing' || s.state === 'loading';
  const status = s.state === 'playing' ? 'يعمل الآن' : s.state === 'loading' ? 'جارٍ الاتصال…' : s.state === 'error' ? 'تعذر البث، جرّب قناة أخرى' : 'متوقف';
  const ib = 'w-8 h-8 rounded-xl flex items-center justify-center bg-white/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition';
  return (
    <div ref={box} className="relative shrink-0" dir="rtl">
      <div className={`flex h-9 items-center gap-1 ps-1 pe-2.5 rounded-full border shadow-sm transition-colors ${
        s.state === 'playing' ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400/60 text-emerald-700 dark:text-emerald-300'
          : s.state === 'error' ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          : 'bg-slate-100 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}>
        <button type="button" onClick={() => (on ? stopQuranRadio() : void playQuranRadio())}
          title={on ? 'إيقاف الإذاعة' : 'تشغيل إذاعة القرآن الكريم'} aria-label={on ? 'إيقاف الإذاعة' : 'تشغيل إذاعة القرآن الكريم'}
          className="w-7 h-7 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shrink-0 transition active:scale-95">
          {on ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
        </button>
        <button type="button" onClick={() => setOpen(o => !o)} title="القناة والصوت" aria-label="القناة والصوت"
          className="flex items-center gap-1.5 text-xs font-bold select-none cursor-pointer h-full ps-1">
          <Equalizer active={s.state === 'playing'} />
          <span className="hidden xl:inline max-w-[110px] truncate">{s.state === 'error' ? 'تعذر البث' : s.state === 'loading' ? 'جارٍ الاتصال…' : 'القرآن الكريم'}</span>
        </button>
      </div>
      {open && (
        <div className="absolute top-full end-0 mt-2 w-80 z-50 rounded-2xl border border-emerald-500/30 shadow-xl overflow-hidden bg-white dark:bg-slate-900">
          <div className="px-4 pt-3 pb-3 bg-gradient-to-br from-emerald-600 to-teal-700 text-white">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black">إذاعة القرآن الكريم</span>
              <Equalizer active={s.state === 'playing'} className="h-5" />
            </div>
            <div className="mt-1 text-[11px] text-emerald-50/90 truncate">{QURAN_CHANNELS[idx].name}</div>
            <div className={`mt-0.5 text-[10px] ${s.state === 'error' ? 'text-amber-200' : 'text-emerald-100/80'}`}>{status}</div>
          </div>
          <div className="p-3 space-y-3 bg-emerald-50/50 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <button type="button" className={ib} onClick={() => go(1)} title="القناة التالية"><ChevronRight className="w-4 h-4" /></button>
              <button type="button" onClick={() => (on ? stopQuranRadio() : void playQuranRadio())} title={on ? 'إيقاف' : 'تشغيل'}
                className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition">
                {on ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}<span>{on ? 'إيقاف' : 'تشغيل'}</span>
              </button>
              <button type="button" className={ib} onClick={() => go(-1)} title="القناة السابقة"><ChevronLeft className="w-4 h-4" /></button>
            </div>
            <select value={s.channelId} onChange={e => setQuranChannel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold px-2 py-2">
              {QURAN_CHANNELS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <div className="flex items-center gap-2">
              <button type="button" className={ib} onClick={() => setQuranVolume(s.volume - 0.1)} title="خفض الصوت"><Volume1 className="w-4 h-4" /></button>
              <input type="range" min={5} max={100} value={Math.round(s.volume * 100)} onChange={e => setQuranVolume(Number(e.target.value) / 100)} className="flex-1 min-w-0 accent-emerald-600" />
              <button type="button" className={ib} onClick={() => setQuranVolume(s.volume + 0.1)} title="رفع الصوت"><Volume2 className="w-4 h-4" /></button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
