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
    return <img src={source || undefined} alt={name} className="h-28 w-full object-cover rounded-lg" />;
};

export const FloorPlanInteriorsEditor = ({ value = [], onChange, disabled = false }: {
    value?: InteriorDraft[]; onChange: (value: InteriorDraft[]) => void; disabled?: boolean;
}) => {
    const [error, setError] = useState('');
    const update = (id: string, change: Partial<InteriorDraft>) => onChange(value.map(interior => interior.id === id ? { ...interior, ...change } : interior));
    return <fieldset disabled={disabled} className="space-y-4 disabled:opacity-60">
        <p className="text-sm text-slate-500">Add the interior options available for this model. Each interior has its own photos.</p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {value.length === 0 && <p className="text-sm text-slate-500">No interiors added yet.</p>}
        {value.map((interior, index) => <div key={interior.id} className="p-4 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3">
            <div className="flex gap-3 items-end">
                <label className="flex-1 text-sm text-slate-700 dark:text-slate-200">Interior name
                    <input value={interior.name} maxLength={100} onChange={event => update(interior.id, { name: event.target.value })} placeholder="e.g. Modern, Classic, Nordic" aria-label={`Interior ${index + 1} name`} className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800" />
                </label>
                <button type="button" onClick={() => onChange(value.filter(item => item.id !== interior.id))} className="text-sm text-red-600 p-2" aria-label={`Remove interior ${index + 1}`}>Remove interior</button>
            </div>
            <p className="text-xs text-slate-500">{interior.photos.length} / 500 photos</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{interior.photos.map((photo, photoIndex) => <div key={`${typeof photo === 'string' ? photo : photo.name}-${photoIndex}`} className="space-y-1">
                <Photo photo={photo} name={`${interior.name || `Interior ${index + 1}`} photo ${photoIndex + 1}`} />
                <button type="button" onClick={() => update(interior.id, { photos: interior.photos.filter((_, position) => position !== photoIndex) })} aria-label={`Remove photo ${photoIndex + 1} from interior ${index + 1}`} className="text-xs text-red-600">Remove photo</button>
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
        </div>)}
        <button type="button" disabled={value.length >= 50} onClick={() => onChange([...value, { id: crypto.randomUUID(), name: '', photos: [] }])} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-bold disabled:opacity-50">Add interior</button>
    </fieldset>;
};
