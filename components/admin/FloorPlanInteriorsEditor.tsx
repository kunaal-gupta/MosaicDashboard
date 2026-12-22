import React, { useEffect, useState } from 'react';

export type InteriorDraft = { id: string; name: string; photos: (string | File)[] };

const Photo = ({ photo, name }: { photo: string | File; name: string }) => {
    const [source, setSource] = useState(typeof photo === 'string' ? photo : '');
    useEffect(() => {
        if (typeof photo === 'string') { setSource(photo); return; }
        const url = URL.createObjectURL(photo);
        setSource(url);
        return () => URL.revokeObjectURL(url);
    }, [photo]);
    return <img src={source || undefined} alt={name} loading="lazy" decoding="async" className="h-28 w-full object-cover rounded-lg" />;
};

export const FloorPlanInteriorsEditor = ({ value = [], onChange, disabled = false }: {
    value?: InteriorDraft[]; onChange: (value: InteriorDraft[]) => void; disabled?: boolean;
}) => {
    const [error, setError] = useState('');
    const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
    const update = (id: string, change: Partial<InteriorDraft>) => onChange(value.map(interior => interior.id === id ? { ...interior, ...change } : interior));
    const photoCount = value.reduce((total, interior) => total + interior.photos.length, 0);
    return <fieldset disabled={disabled} className="space-y-4 disabled:opacity-60">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-800 p-4">
            <div><h4 className="font-bold text-slate-900 dark:text-white">Model interiors</h4><p className="mt-1 text-xs text-slate-500">Keep each design package and its photos together. Expand an interior to edit it.</p></div>
            <span role="status" className="rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-3 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-300">{value.length} {value.length === 1 ? 'interior' : 'interiors'} · {photoCount} {photoCount === 1 ? 'photo' : 'photos'}</span>
        </div>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {value.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-sm text-slate-500">No interiors yet. Add a design package to start its photo collection.</p>}
        {value.map((interior, index) => <details key={interior.id} open={expanded.has(interior.id)} onToggle={event => {
            const open = event.currentTarget.open;
            setExpanded(previous => { const next = new Set(previous); if (open) next.add(interior.id); else next.delete(interior.id); return next; });
        }} className="overflow-hidden border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900">
            <summary className="cursor-pointer px-4 py-4 text-slate-900 dark:text-white focus-visible:outline-emerald-500">
                <span className="ml-2 font-semibold">{interior.name.trim() || `Interior ${index + 1}`}</span>
                <span className="ml-3 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-500">{interior.photos.length} {interior.photos.length === 1 ? 'photo' : 'photos'}</span>
            </summary>
            {expanded.has(interior.id) && <div className="border-t border-slate-100 dark:border-slate-800 p-4 space-y-4">
                <div className="flex flex-wrap gap-3 items-end">
                    <label className="flex-1 text-sm text-slate-700 dark:text-slate-200">Interior name
                        <input value={interior.name} maxLength={100} onChange={event => update(interior.id, { name: event.target.value })} placeholder="e.g. Modern, Classic, Nordic" aria-label={`Interior ${index + 1} name`} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800" />
                    </label>
                    <button type="button" onClick={() => { onChange(value.filter(item => item.id !== interior.id)); setError(''); }} className="text-sm text-red-600 p-2" aria-label={`Remove interior ${index + 1}`}>Remove interior</button>
                </div>
                <p className="text-xs text-slate-500">{interior.photos.length} / 500 photos · JPG, PNG, WebP or GIF · up to 10 MB each</p>
                <div className="grid max-h-96 overflow-y-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">{interior.photos.map((photo, photoIndex) => <div key={`${typeof photo === 'string' ? photo : photo.name}-${photoIndex}`} className="space-y-1">
                    <Photo photo={photo} name={`${interior.name || `Interior ${index + 1}`} photo ${photoIndex + 1}`} />
                    <button type="button" onClick={() => { update(interior.id, { photos: interior.photos.filter((_, position) => position !== photoIndex) }); setError(''); }} aria-label={`Remove photo ${photoIndex + 1} from interior ${index + 1}`} className="text-xs text-red-600">Remove photo</button>
                </div>)}</div>
                <label className="block text-sm text-slate-700 dark:text-slate-200">Add interior photos
                    <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" aria-label={`Photos for interior ${index + 1}`} className="block mt-2 w-full text-sm" onChange={event => {
                        const files = Array.from(event.target.files || []);
                        event.target.value = '';
                        if (interior.photos.length + files.length > 500) { setError('Each interior supports up to 500 photos.'); return; }
                        if (files.some(file => !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) || file.size > 10 * 1024 * 1024)) { setError('Choose JPG, PNG, WebP, or GIF photos up to 10 MB each.'); return; }
                        setError('');
                        update(interior.id, { photos: [...interior.photos, ...files] });
                    }} />
                </label>
            </div>}
        </details>)}
        <button type="button" disabled={value.length >= 50} onClick={() => {
            const id = crypto.randomUUID();
            setExpanded(previous => new Set([...previous, id]));
            setError('');
            onChange([...value, { id, name: '', photos: [] }]);
        }} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-bold disabled:opacity-50">Add interior</button>
    </fieldset>;
};
