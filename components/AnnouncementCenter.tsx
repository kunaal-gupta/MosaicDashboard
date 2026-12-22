import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Bell, ChevronRight, Megaphone, X } from 'lucide-react';
import { Announcement } from '../types';
import { fetchPublishedAnnouncements } from './api/announcements';

const isPersistentBuildbaseNotice = (item: Announcement) => item.frequency === 'always' && item.automationKey?.startsWith('buildbase-api:') === true;
const seenKey = (item: Announcement) => `mozaic_announcement_${item.id}`;
const canAutoShow = (item: Announcement) => {
  if (item.frequency === 'always') return true;
  const storage = item.frequency === 'once_per_session' ? sessionStorage : localStorage;
  const seen = storage.getItem(seenKey(item));
  return item.frequency === 'once_per_session' ? !seen : seen !== new Date().toISOString().slice(0, 10);
};
const markSeen = (item: Announcement) => {
  if (item.frequency === 'always') return;
  const storage = item.frequency === 'once_per_session' ? sessionStorage : localStorage;
  storage.setItem(seenKey(item), item.frequency === 'once_per_day' ? new Date().toISOString().slice(0, 10) : 'seen');
};

export const AnnouncementCenter: React.FC<{ path: string; viewerKey?: string }> = ({ path, viewerKey }) => {
  const [items, setItems] = useState<Announcement[]>([]);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const shownPopups=useRef(new Set<string>());
  const [popup, setPopup] = useState<Announcement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    shownPopups.current.clear();
    setItems([]);
    setPopup(null);
    const load = () => {
      if (document.visibilityState === 'hidden') return;
      void fetchPublishedAnnouncements(path, Boolean(viewerKey), controller.signal)
        .then(data => {
          if (!controller.signal.aborted && Array.isArray(data)) setItems(data);
        })
        .catch(() => { /* Retain notices during a transient network failure. */ });
    };
    load();
    const timer = window.setInterval(load, 30000);
    window.addEventListener('focus', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
      document.removeEventListener('visibilitychange', load);
    };
  }, [path, viewerKey]);

  useEffect(() => {
    if (popup) {
      const current = items.find(item => item.id === popup.id && item.display === 'popup');
      if (current !== popup) setPopup(current ?? null);
      return;
    }
    const next = items.find(item => item.display === 'popup' && !shownPopups.current.has(item.id) && canAutoShow(item));
    if (next) { shownPopups.current.add(next.id); markSeen(next); setPopup(next); }
  }, [items, popup]);

  const bars = useMemo(() => items.filter(item => item.display !== 'popup' && (isPersistentBuildbaseNotice(item) || !dismissed.has(item.id)) && canAutoShow(item)), [items, dismissed]);
  const dismiss = (item: Announcement) => { markSeen(item); setDismissed(previous => new Set(previous).add(item.id)); };

  return <>
    <button onClick={() => setOpen(true)} aria-label={`View announcements (${items.length})`}
      className="fixed right-3 bottom-24 z-[55] flex h-10 items-center gap-2 rounded-full border border-white/15 bg-slate-900/95 px-3 text-white shadow-xl backdrop-blur transition hover:-translate-y-0.5 hover:bg-slate-800 md:right-5 md:bottom-5">
      <Bell className="h-4 w-4 text-emerald-300"/><span className="hidden text-xs font-bold sm:inline">Announcements</span>
      {items.length > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-400 px-1 text-[10px] font-black text-slate-950">{items.length}</span>}
    </button>

    {bars.map(item => <div key={item.id} className="relative z-40 overflow-hidden border-b border-emerald-300/20 bg-gradient-to-r from-slate-950 via-emerald-950 to-slate-950 px-12 py-2.5 text-white shadow-lg">
      <div className={item.display === 'ticker' ? 'announcement-ticker whitespace-nowrap' : 'mx-auto flex max-w-5xl items-center justify-center gap-3 text-center'}>
        <span className="mr-3 inline-flex items-center gap-2 text-sm"><Megaphone className="inline h-4 w-4 text-emerald-300"/><strong>{item.title}</strong><span className="text-slate-200">{item.message}</span></span>
      </div>
      {!isPersistentBuildbaseNotice(item) && <button onClick={() => dismiss(item)} aria-label="Dismiss announcement" className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-300 hover:bg-white/10 hover:text-white"><X className="h-4 w-4"/></button>}
    </div>)}

    {open && <div className="fixed inset-0 z-[80] flex justify-end bg-slate-950/55 backdrop-blur-sm" onMouseDown={() => setOpen(false)}>
      <aside className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl dark:bg-slate-900" onMouseDown={event => event.stopPropagation()}>
        <div className="flex items-center justify-between"><div><p className="text-xs font-black uppercase tracking-[.2em] text-emerald-500">Newsroom</p><h2 className="mt-1 text-2xl font-black text-slate-900 dark:text-white">Announcements</h2></div><button onClick={() => setOpen(false)} className="rounded-full border border-slate-200 p-2 dark:border-slate-700"><X className="h-5 w-5"/></button></div>
        <div className="mt-7 space-y-3">{items.length ? items.map(item => <article key={item.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800"><div className="flex gap-3"><div className="mt-0.5 rounded-xl bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"><Megaphone className="h-4 w-4"/></div><div><h3 className="font-extrabold text-slate-900 dark:text-white">{item.title}</h3><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{item.message}</p><p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Published {new Date(item.startsAt).toLocaleDateString()}</p></div></div></article>) : <div className="rounded-3xl border border-dashed border-slate-300 py-14 text-center text-sm text-slate-500 dark:border-slate-700">You're all caught up.</div>}</div>
      </aside>
    </div>}

    {popup && <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"><div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl dark:bg-slate-900"><div className="h-2 bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-500"/><button onClick={() => setPopup(null)} className="absolute right-4 top-5 rounded-full bg-slate-100 p-2 dark:bg-slate-800"><X className="h-5 w-5"/></button><div className="p-8"><div className="mb-5 inline-flex rounded-2xl bg-emerald-100 p-3 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"><Megaphone className="h-6 w-6"/></div><h2 className="pr-8 text-2xl font-black text-slate-900 dark:text-white">{popup.title}</h2><p className="mt-3 whitespace-pre-line text-base leading-7 text-slate-600 dark:text-slate-300">{popup.message}</p><button onClick={() => setPopup(null)} className="mt-7 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-black text-slate-950 hover:bg-emerald-400">Got it <ChevronRight className="h-4 w-4"/></button></div></div></div>}
  </>;
};
