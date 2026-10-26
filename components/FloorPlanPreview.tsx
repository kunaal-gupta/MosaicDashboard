import React, { useEffect, useRef, useState } from 'react';
import { Base44RadarSync } from './admin/Base44RadarSync';

type FloorPlan = { id: string; name: string; [field: string]: unknown };
const fields = ['type', 'beds', 'baths', 'size_sqft', 'price', 'builder_id', 'portal', 'sort_order', 'status', 'auto_synced', 'created_date', 'updated_date', 'created_by_id'];
const label = (field: string) => field.replace(/_/g, ' ');
const value = (item: unknown) => item == null || item === '' ? '—' : typeof item === 'object' ? JSON.stringify(item) : String(item);
const safeUrl = (item: unknown): string | undefined => {
    if (typeof item !== 'string') return;
    try { const url = new URL(item); if (url.protocol === 'https:' || url.protocol === 'http:') return url.href; } catch { /* Invalid links are displayed as text only. */ }
};

export const FloorPlanPreview: React.FC = () => {
    const [records, setRecords] = useState<FloorPlan[] | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [selected, setSelected] = useState<string | null>(null);
    const [fetchedAt, setFetchedAt] = useState('');
    const request = useRef<AbortController | null>(null);
    useEffect(() => () => request.current?.abort(), []);

    const fetchRecords = async () => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setLoading(true);
        setError('');
        const timeout = setTimeout(() => controller.abort(), 30000);
        try {
            const response = await fetch('/api/admin-data/base44/floor-plans', { signal: controller.signal, headers: { Authorization: `Bearer ${localStorage.getItem('mozaic_token') || ''}` } });
            const body = await response.json().catch(() => null);
            if (!response.ok) throw new Error(body?.error || `Fetch failed (${response.status}).`);
            if (!Array.isArray(body) || !body.every(row => row && typeof row.id === 'string' && typeof row.name === 'string')) throw new Error('The API returned an unexpected floor-plan response.');
            setRecords(body);
            setSelected(null);
            setFetchedAt(new Date().toLocaleString());
        } catch (err) {
            if (request.current === controller) setError(controller.signal.aborted ? 'The request timed out. Please try again.' : err instanceof Error ? err.message : 'Unable to fetch floor plans.');
        } finally {
            clearTimeout(timeout);
            if (request.current === controller) setLoading(false);
        }
    };
    const detail = records?.find(record => record.id === selected);
    const galleryUrls = Array.isArray(detail?.galleries) ? detail.galleries.map(item => safeUrl(typeof item === 'string' ? item : item?.url || item?.image_url || item?.src)).filter((url): url is string => !!url) : [];
    return <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
            <div><h2 className="text-2xl font-bold text-slate-900 dark:text-white">Base44 Floor Plans</h2><p className="text-sm text-slate-500 mt-2">Fetch and preview floor plans. Previewing does not change your dashboard data.</p></div>
            <button onClick={fetchRecords} disabled={loading} className="px-6 py-3 bg-emerald-600 text-white font-bold rounded-xl disabled:opacity-50 disabled:cursor-wait">{loading ? 'Fetching…' : 'Fetch Floor Plans'}</button>
        </div>
        <Base44RadarSync />
        {error && <div role="alert" className="p-4 rounded-xl bg-red-50 text-red-700 border border-red-200">{error}{records && <p className="mt-1 text-sm">The previous preview is still shown below.</p>}</div>}
        <p role="status" className="text-sm text-slate-500">{loading ? 'Loading floor plans from Base44…' : records ? `${records.length} floor plans · Last fetched ${fetchedAt}` : 'Click Fetch Floor Plans to load a preview.'}</p>
        {records?.length === 0 && <div className="p-10 text-center bg-white dark:bg-slate-900 rounded-2xl text-slate-500">No floor plans were returned.</div>}
        {!!records?.length && <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-sm text-left text-slate-700 dark:text-slate-300"><caption className="sr-only">Fetched Base44 floor plans</caption><thead className="bg-slate-50 dark:bg-slate-800"><tr>{['Name', 'Type', 'Beds', 'Baths', 'Sq ft', 'Price', 'Portal', 'Status', 'Details'].map(title => <th key={title} scope="col" className="p-4 whitespace-nowrap">{title}</th>)}</tr></thead>
                <tbody>{records.map(record => <tr key={record.id} className="border-t border-slate-100 dark:border-slate-800"><th scope="row" className="p-4">{record.name}</th>{['type', 'beds', 'baths', 'size_sqft', 'price', 'portal', 'status'].map(field => <td key={field} className="p-4">{value(record[field])}</td>)}<td className="p-4"><button onClick={() => setSelected(record.id)} aria-label={`Preview ${record.name}`} className="font-bold text-emerald-600">Preview</button></td></tr>)}</tbody>
            </table>
        </div>}
        {detail && <article className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5 text-slate-900 dark:text-white">
            <div className="flex justify-between gap-4"><h3 className="text-xl font-bold">{detail.name}</h3><button onClick={() => setSelected(null)} className="text-slate-500">Close preview</button></div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{['id', ...fields].map(field => <div key={field}><dt className="text-xs uppercase text-slate-500">{label(field)}</dt><dd className="mt-1 break-words">{value(detail[field])}</dd></div>)}</dl>
            {['pdf_url', 'tour_url'].map(field => <div key={field}><h4 className="text-xs uppercase text-slate-500">{label(field)}</h4>{safeUrl(detail[field]) ? <a href={safeUrl(detail[field])} target="_blank" rel="noopener noreferrer" className="text-emerald-600 underline">{field === 'pdf_url' ? 'Open floor-plan PDF' : 'Open virtual tour'}</a> : <p>{value(detail[field])}</p>}</div>)}
            {!!galleryUrls.length && <div className="grid grid-cols-2 md:grid-cols-3 gap-4">{galleryUrls.map((url, index) => <a key={`${index}-${url}`} href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={`${detail.name} gallery image ${index + 1}`} loading="lazy" referrerPolicy="no-referrer" className="w-full h-48 object-contain bg-slate-50 dark:bg-slate-800 rounded-xl" /></a>)}</div>}
            <details><summary className="cursor-pointer font-bold">Gallery data</summary><pre className="mt-3 p-4 bg-slate-50 dark:bg-slate-800 rounded-xl overflow-auto text-xs">{JSON.stringify(detail.galleries ?? [], null, 2)}</pre></details>
            <details><summary className="cursor-pointer font-bold">Raw record</summary><pre className="mt-3 p-4 bg-slate-50 dark:bg-slate-800 rounded-xl overflow-auto text-xs">{JSON.stringify(detail, null, 2)}</pre></details>
        </article>}
    </section>;
};
