import React, { useEffect, useState } from 'react';
import {
  announcementDisplays,
  announcementFrequencies,
  announcementPages,
  defaultBuildbaseAnnouncementTemplate,
  type BuildbaseAnnouncementTemplate,
} from '../../backend/shared/buildbaseAnnouncementTemplate';
import { fetchBuildbaseAnnouncementTemplate, saveBuildbaseAnnouncementTemplate } from '../api/announcements';

const inputClass = 'mt-2 w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-700 dark:bg-slate-900';

export function BuildbaseAnnouncementSettings() {
  const [template, setTemplate] = useState<BuildbaseAnnouncementTemplate>(defaultBuildbaseAnnouncementTemplate);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let current = true;
    fetchBuildbaseAnnouncementTemplate().then(value => {
      if (!current) return;
      setTemplate(value);
      setLoadState('ready');
    }).catch(() => {
      if (current) setLoadState('failed');
    });
    return () => { current = false; };
  }, [revision]);

  const edit = (changes: Partial<BuildbaseAnnouncementTemplate>) => {
    setTemplate(previous => ({ ...previous, ...changes }));
    setSaved(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      setTemplate(await saveBuildbaseAnnouncementTemplate(template));
      setSaved(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to save the BuildBase template.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <details className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <summary className="cursor-pointer font-extrabold text-slate-900 dark:text-white">Automatic BuildBase announcement</summary>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        RADAR uses this template when the BuildBase inventory feed fails and clears the notice when the feed recovers.
      </p>
      {loadState === 'loading' && <p role="status" className="mt-4 text-sm">Loading template…</p>}
      {loadState === 'failed' && (
        <div className="mt-4 flex items-center gap-3 text-sm">
          <p role="alert">Unable to load the BuildBase template.</p>
          <button type="button" className="font-semibold underline" onClick={() => {
            setLoadState('loading');
            setRevision(value => value + 1);
          }}>Retry</button>
        </div>
      )}
      {loadState === 'ready' && (
        <form className="mt-4" onSubmit={submit}>
          <fieldset disabled={saving} className="grid gap-4 text-sm text-slate-900 sm:grid-cols-2 dark:text-slate-100">
            <p className="sm:col-span-2 text-slate-600 dark:text-slate-300">
              Use <code>{'{{date}}'}</code>, <code>{'{{time}}'}</code>, or <code>{'{{timezone}}'}</code> in the title or descriptions to insert the time of the failed update in the sync schedule’s time zone.
            </p>
            <label className="sm:col-span-2 font-semibold">Title
              <input className={inputClass} required maxLength={120} value={template.title} onChange={event => edit({ title: event.target.value })} />
            </label>
            <label className="font-semibold">Client and guest description
              <textarea className={inputClass} required maxLength={1000} rows={4} value={template.clientMessage} onChange={event => edit({ clientMessage: event.target.value })} />
            </label>
            <label className="font-semibold">Agent and SuperAdmin description
              <textarea className={inputClass} required maxLength={1000} rows={4} value={template.staffMessage} onChange={event => edit({ staffMessage: event.target.value })} />
            </label>
            <label className="font-semibold">Display style
              <select className={inputClass} value={template.display} onChange={event => edit({ display: event.target.value as BuildbaseAnnouncementTemplate['display'] })}>
                {Object.entries(announcementDisplays).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="font-semibold">Frequency
              <select className={inputClass} value={template.frequency} onChange={event => edit({ frequency: event.target.value as BuildbaseAnnouncementTemplate['frequency'] })}>
                {Object.entries(announcementFrequencies).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <fieldset className="sm:col-span-2">
              <legend className="font-semibold">Show on pages</legend>
              <div className="mt-2 flex flex-wrap gap-3">
                {announcementPages.map(page => (
                  <label key={page.value} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
                    <input type="checkbox" className="accent-emerald-600" checked={template.pages.includes(page.value)} onChange={event => edit({
                      pages: event.target.checked
                        ? page.value === 'all' ? ['all'] : [...template.pages.filter(value => value !== 'all'), page.value]
                        : template.pages.filter(value => value !== page.value),
                    })} />
                    {page.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button type="submit" disabled={!template.pages.length} className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-40">
                {saving ? 'Saving…' : 'Save BuildBase template'}
              </button>
              {saved && <p role="status">Template saved.</p>}
              {error && <p role="alert" className="text-red-600 dark:text-red-300">{error}</p>}
            </div>
          </fieldset>
        </form>
      )}
    </details>
  );
}
