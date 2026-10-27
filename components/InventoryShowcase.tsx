import React, { useEffect, useState } from 'react';
import { InventoryItem } from '../types';

export const safeMediaUrl = (value?: string) => {
  if (!value) return undefined;
  try { const url = new URL(value, window.location.origin); return ['https:', 'http:'].includes(url.protocol) ? url.href : undefined; } catch { return undefined; }
};

export const PropertyImages = ({ item }: { item: InventoryItem }) => {
  const [category, setCategory] = useState('Both');
  const images = [ ...(category !== 'Interior' ? (item.modelImages || []).map(url => ({ url, label: `${item.model} model` })) : []), ...(category !== 'Model' ? (item.interiorImages || []).map(url => ({ url, label: `${item.interior} interior` })) : []) ].filter(image => safeMediaUrl(image.url));
  return <section aria-label={`Property images for ${item.address}`} className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">Property images</h3><div className="flex gap-2">{['Both', 'Model', 'Interior'].map(label => <button key={label} aria-pressed={category === label} onClick={() => setCategory(label)} className={`px-3 py-1 rounded-full text-xs border ${category === label ? 'bg-emerald-700 text-white' : 'border-slate-300'}`}>{label}</button>)}</div></div>
    {images.length ? <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{images.map((image, index) => <figure key={`${image.url}-${index}`}><img src={image.url} alt={`${image.label} — ${item.address}`} loading="lazy" className="w-full h-56 object-cover rounded-xl" /><figcaption className="text-xs text-slate-500 mt-2">{image.label}</figcaption></figure>)}</div> : <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">{category === 'Both' ? 'Model and interior photos' : `${category} photos`} have not been provided for this home.</div>}
  </section>;
};

export const isQuickPossession = (item: InventoryItem, now = new Date()) => {
  if (item.status !== 'Available') return false;
  if (/^(immediate|ready now|quick possession)$/i.test(item.possession.trim())) return true;
  // Only explicit, future possession dates within 90 days qualify; historical dates need confirmation.
  if (/month/i.test(item.possession) || item.possession === 'TBD') return false;
  const date = new Date(item.possession);
  const days = (date.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000;
  return days >= 0 && days <= 90;
};

export const InventoryShowcase = ({ items, userId, community }: { items: InventoryItem[]; userId: string; community: string }) => {
  const [tab, setTab] = useState('All Inventory');
  const key = `mozaic-hotlist:${userId}`;
  const [saved, setSaved] = useState<string[]>([]);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => { try { const value = JSON.parse(localStorage.getItem(key) || '[]'); setSaved(Array.isArray(value) ? value.filter(id => typeof id === 'string') : []); } catch { setSaved([]); } }, [key]);
  const toggle = (id: string) => { const next = saved.includes(id) ? saved.filter(value => value !== id) : [...saved, id]; setSaved(next); try { localStorage.setItem(key, JSON.stringify(next)); setStorageError(false); } catch { setStorageError(true); } };
  const collections: Record<string, InventoryItem[]> = {
    'All Inventory': items,
    'Quick Possession': items.filter(item => isQuickPossession(item)),
    'My Hotlist': items.filter(item => saved.includes(item.id)),
    'Promotions': items.filter(item => item.status === 'Available' && item.promotion && (!item.promotion.expiresOn || new Date(`${item.promotion.expiresOn}T23:59:59`).getTime() >= Date.now()))
  };
  return <section id="inventory-showcase" className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 text-slate-900 dark:text-white">
    <p className="text-xs uppercase tracking-widest text-emerald-600 font-semibold">Explore {community}</p><h2 className="text-3xl font-serif mt-2">Inventory showcase</h2><p className="text-sm text-slate-500 mt-2">Compare home details, explore model and interior photos, and keep your favourites together. Current search and filters apply.</p>
    <div className="flex flex-wrap gap-2 my-6" aria-label="Inventory collections">{Object.entries(collections).map(([label, homes]) => <button key={label} aria-pressed={tab === label} onClick={() => setTab(label)} className={`px-4 py-3 rounded-xl border text-sm ${tab === label ? 'bg-emerald-700 border-emerald-700 text-white' : 'border-slate-300 dark:border-slate-700'}`}>{label} <span className="ml-2 opacity-70">{homes.length}</span></button>)}</div>
    {tab === 'Quick Possession' && <p className="text-sm text-slate-500 mb-4">Available homes listed for immediate possession or with a future possession date within 90 days. Confirm timing with the builder.</p>}
    {storageError && <p role="status" className="text-sm text-amber-600 mb-4">Your hotlist is available for this visit, but could not be saved in this browser.</p>}
    {!collections[tab].length && <div role="status" className="p-10 rounded-2xl border border-dashed border-slate-300 text-center text-slate-500">{tab === 'My Hotlist' ? 'Save homes from All Inventory to build your hotlist.' : tab === 'Promotions' ? 'No active promotions have been provided for these homes.' : 'No homes match this collection and your current filters.'}</div>}
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">{collections[tab].map(item => <article key={item.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 sm:p-6 space-y-5">
      <PropertyImages item={item} />
      <div className="flex justify-between gap-4"><div><p className="text-xs text-emerald-600 font-semibold">{item.status} · {item.builder || 'Builder not specified'}</p><h3 className="text-xl font-semibold mt-1">{item.address}</h3><p className="text-sm text-slate-500">{item.model} · {item.type}</p></div><button aria-pressed={saved.includes(item.id)} aria-label={`${saved.includes(item.id) ? 'Remove' : 'Save'} ${item.address} ${saved.includes(item.id) ? 'from' : 'to'} hotlist`} onClick={() => toggle(item.id)} className="border rounded-lg px-3 py-2 text-sm self-start">{saved.includes(item.id) ? '♥ Saved' : '♡ Save'}</button></div>
      <div className="flex justify-between gap-3"><strong className="text-2xl">{item.price}</strong><span className="text-sm">{item.bed} beds · {item.bath} baths · {item.sqft.toLocaleString()} sqft</span></div>
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">{[['Interior', item.interior], ['Possession', item.possession], ['Garage', item.garageType], ['Side entry', item.sideEntry], ['Landscaped', item.landscaped], ['Basement', item.basement || 'Not specified'], ['Den level', item.denLevel || 'Not specified'], ['Block / lot', item.blockLot]].map(([label, value]) => <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="font-medium mt-1">{value}</dd></div>)}</dl>
      {tab === 'Promotions' && item.promotion && <div className="p-4 bg-emerald-50 dark:bg-emerald-950 rounded-xl"><h4 className="font-semibold">{item.promotion.title}</h4><p className="text-sm mt-1">{item.promotion.description}</p>{item.promotion.expiresOn && <p className="text-xs mt-2">Ends {item.promotion.expiresOn}</p>}</div>}
      {safeMediaUrl(item.virtualTourUrl) ? <a href={safeMediaUrl(item.virtualTourUrl)} target="_blank" rel="noopener noreferrer" className="text-sm text-emerald-600 underline">View 3D Virtual Tour ↗</a> : <p className="text-xs text-slate-500">3D virtual tour not yet available.</p>}
    </article>)}</div>
  </section>;
};
