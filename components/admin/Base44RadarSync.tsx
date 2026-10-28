import React, { useEffect, useRef, useState } from 'react';
import type {
  SyncPreview,
  SyncChoice,
  SyncJob,
  PreviewPlan,
  PreviewInterior,
  IncomingImage
} from '../../backend/services/base44SyncModel';

import { previewIssues, syncResolution, syncPlanId, syncInteriorId } from './syncIssues';

const ROOT = '/api/admin-data/base44/sync';
const headers = () => ({
  Authorization: `Bearer ${localStorage.getItem('mozaic_token') || ''}`,
  'Content-Type': 'application/json'
});
async function api<T>(route: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${ROOT}${route}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: headers(),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error || `Request failed (${response.status}).`);
  return result;
}
const choicesFrom = (preview: SyncPreview): SyncChoice[] =>
  preview.plans.map((plan) => ({
    sourceId: plan.sourceId,
    selected: plan.selected,
    targetId: plan.targetId,
    create: plan.create,
    interiors: plan.interiors.map((interior) => ({
      key: interior.key,
      selected: interior.selected,
      name: interior.name
    }))
  }));
const buttonClass =
  'px-4 py-2 rounded-lg font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed';
const inputClass =
  'px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm';

function Thumbnail({
  src,
  authenticated = false,
  alt,
  onOpen
}: {
  src: string;
  authenticated?: boolean;
  alt: string;
  onOpen: (url: string, title: string) => void;
}) {
  const [url, setUrl] = useState(authenticated ? '' : src);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!authenticated) {
      setUrl(src);
      return;
    }
    const controller = new AbortController();
    let objectUrl = '';
    fetch(src, { headers: headers(), signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw Error('Image unavailable');
        return response.blob();
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, authenticated]);
  if (failed)
    return (
      <div className="h-28 p-3 text-xs bg-slate-100 dark:bg-slate-800 rounded-lg">
        Image unavailable. Refresh the preview.
      </div>
    );
  return (
    <button
      type="button"
      disabled={!url}
      onClick={() => onOpen(url, alt)}
      className="w-full"
      aria-label={`View full size: ${alt}`}
    >
      <img
        loading="lazy"
        src={url || undefined}
        onError={() => setFailed(true)}
        alt={alt}
        className="w-full h-28 object-contain bg-slate-100 dark:bg-slate-800 rounded-lg"
      />
    </button>
  );
}
function InteriorCard({
  interior,
  choice,
  previewId,
  sourceId,
  disabled,
  onChange,
  onOpen
}: {
  interior: PreviewInterior;
  choice: SyncChoice['interiors'][number];
  previewId: string;
  sourceId: string;
  disabled: boolean;
  onChange: (change: Partial<SyncChoice['interiors'][number]>) => void;
  onOpen: (url: string, title: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const count = (action: IncomingImage['action']) =>
    interior.images.filter((image) => image.action === action).length;
  return (
    <details
      id={syncInteriorId(sourceId, interior.key)}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
    >
      <summary className="cursor-pointer p-4 font-semibold text-slate-900 dark:text-white">
        {interior.name || 'Unnamed interior — needs review'} ·{' '}
        {interior.existingId ? 'Existing Radar interior' : 'New interior'}
        <span className="block text-xs font-normal mt-1 text-slate-500">
          Radar: {interior.existingPhotos.length} photos · NHE: {interior.images.length} incoming
          · {count('add')} add · {count('skip')} skip · {count('update')} append updated version ·{' '}
          {count('failed')} failed downloads
        </span>
      </summary>
      {open && (
        <div className="px-4 pb-4 space-y-4">
          <div className="flex flex-wrap gap-3 items-center">
            <label className="text-sm">
              <input
                type="checkbox"
                checked={choice.selected}
                disabled={disabled}
                onChange={(event) => onChange({ selected: event.target.checked })}
              />{' '}
              Sync this interior
            </label>
            <label className="text-sm">
              Interior name{' '}
              <input
                aria-label={`Interior name ${interior.key} for ${sourceId}`}
                value={choice.name}
                maxLength={100}
                disabled={disabled}
                onChange={(event) => onChange({ name: event.target.value })}
                className={inputClass}
              />
            </label>
          </div>
          {interior.warnings.map((message, index) => (
            <p key={index} className="text-sm text-amber-700 dark:text-amber-300">
              {message}
            </p>
          ))}
          <div className="grid md:grid-cols-2 gap-4">
            <section className="p-3 rounded-xl border border-slate-300 dark:border-slate-700">
              <h4 className="font-bold text-sm mb-3">Existing Radar photos · preserved</h4>
              {!interior.existingPhotos.length && (
                <p className="text-sm text-slate-500">No existing photos.</p>
              )}
              <div className="grid grid-cols-2 gap-3">
                {interior.existingPhotos.map((photo, index) => (
                  <Thumbnail
                    key={`${photo}-${index}`}
                    src={photo}
                    alt={`${interior.name} Radar photo ${index + 1}`}
                    onOpen={onOpen}
                  />
                ))}
              </div>
            </section>
            <section className="p-3 rounded-xl border border-cyan-300 dark:border-cyan-800 bg-cyan-50/40 dark:bg-cyan-950/20">
              <h4 className="font-bold text-sm mb-3">Incoming NHE photos · source order</h4>
              {!interior.images.length && (
                <p className="text-sm text-slate-500">No incoming images.</p>
              )}
              <div className="grid grid-cols-2 gap-3">
                {interior.images.map((image) => (
                  <div key={image.key} className="space-y-2">
                    {image.hash ? (
                      <Thumbnail
                        authenticated
                        src={`${ROOT}/previews/${previewId}/image?${new URLSearchParams({ source: sourceId, interior: interior.key, image: image.key })}`}
                        alt={`${interior.name} NHE photo ${image.index + 1}`}
                        onOpen={onOpen}
                      />
                    ) : (
                      <div className="h-28 rounded-lg bg-red-50 text-red-700 text-xs p-3">
                        Download failed
                      </div>
                    )}
                    <p
                      className={`text-xs font-bold ${image.action === 'skip' ? 'text-slate-500' : image.action === 'failed' ? 'text-red-600' : 'text-cyan-700 dark:text-cyan-300'}`}
                    >
                      #{image.index + 1} ·{' '}
                      {image.action === 'update'
                        ? 'Append updated version'
                        : image.action.toUpperCase()}
                    </p>
                    <p className="text-xs text-slate-500 break-words">
                      {image.error || image.reason}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
          {interior.existingPhotos.length +
            interior.images.filter((image) => image.action === 'add' || image.action === 'update')
              .length >
            500 && (
            <p className="text-sm text-amber-700">
              This interior may exceed 500 photos. Sync keeps existing photos and reports any images
              it cannot add.
            </p>
          )}
        </div>
      )}
    </details>
  );
}
function PlanCard({
  plan,
  choice,
  preview,
  disabled,
  onChange,
  onOpen
}: {
  plan: PreviewPlan;
  choice: SyncChoice;
  preview: SyncPreview;
  disabled: boolean;
  onChange: (change: Partial<SyncChoice>) => void;
  onOpen: (url: string, title: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      id={syncPlanId(plan.sourceId)}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden"
    >
      <summary className="p-4 cursor-pointer bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white">
        <span className="font-bold">
          NHE: {plan.sourceName} → Radar: {plan.targetName || 'Not matched'}
        </span>
        <span
          className={`ml-3 text-xs font-bold px-2 py-1 rounded-full ${plan.status === 'Matched' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
        >
          {plan.status}
        </span>
        <p className="text-xs text-slate-500 mt-2">
          {plan.interiors.length} interiors ·{' '}
          {plan.interiors.reduce((total, interior) => total + interior.images.length, 0)} incoming
          photos · {choice.selected ? 'Selected' : 'Skipped'}
        </p>
      </summary>
      {open && (
        <div className="p-4 space-y-4">
          <div className="flex flex-wrap gap-3 items-center">
            <label className="text-sm">
              <input
                type="checkbox"
                disabled={disabled || (!choice.targetId && !choice.create)}
                checked={choice.selected}
                onChange={(event) => onChange({ selected: event.target.checked })}
              />{' '}
              Include floor plan
            </label>
            <label className="text-sm">
              Match Radar floor plan{' '}
              <select
                aria-label={`Match Radar floor plan for ${plan.sourceName}`}
                className={inputClass}
                value={choice.targetId || ''}
                disabled={disabled}
                onChange={(event) =>
                  onChange({
                    targetId: event.target.value || undefined,
                    create: false,
                    selected: !!event.target.value
                  })
                }
              >
                <option value="">Automatic / not matched</option>
                {preview.radar.map((target) => (
                  <option key={target.id} value={target.id}>
                    {target.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!choice.targetId && (
            <fieldset disabled={disabled} className="text-sm flex flex-wrap gap-4">
              <legend className="font-bold mb-2">
                Create missing floor plan “{plan.sourceName}”?
              </legend>
              <label>
                <input
                  type="radio"
                  name={`create-${plan.sourceId}`}
                  checked={choice.create}
                  onChange={() => onChange({ create: true, selected: true })}
                />{' '}
                Yes, create model and selected interiors
              </label>
              <label>
                <input
                  type="radio"
                  name={`create-${plan.sourceId}`}
                  checked={!choice.create}
                  onChange={() => onChange({ create: false, selected: false })}
                />{' '}
                No, skip
              </label>
            </fieldset>
          )}
          {plan.warnings.map((warning, index) => (
            <p key={index} className="text-sm text-amber-700 dark:text-amber-300">
              {warning}
            </p>
          ))}
          {plan.details && (
            <section className="rounded-xl border border-cyan-200 bg-cyan-50/40 p-4 dark:border-cyan-900 dark:bg-cyan-950/20">
              <h4 className="text-sm font-bold">Model pricing & plans</h4>
              <p className="mt-1 text-xs text-slate-500">
                Valid NHE values update on confirmation. Missing values keep existing Radar data.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {(['startingPrice', 'floorPlanUrl', 'tourUrl'] as const).map((key) => (
                  <div key={key} className="min-w-0 text-xs">
                    <p className="font-semibold">
                      {
                        {
                          startingPrice: 'Starting price',
                          floorPlanUrl: 'Floor plan PDF',
                          tourUrl: 'Virtual tour'
                        }[key]
                      }
                    </p>
                    <p className="mt-2 break-all text-slate-500">
                      Radar:{' '}
                      {key === 'startingPrice' && plan.details!.current[key]
                        ? `$${Number(plan.details!.current[key]).toLocaleString()}`
                        : plan.details!.current[key] || 'Not set'}
                    </p>
                    <p className="mt-1 break-all text-cyan-800 dark:text-cyan-200">
                      NHE:{' '}
                      {key === 'startingPrice' && plan.details!.incoming[key]
                        ? `$${Number(plan.details!.incoming[key]).toLocaleString()}`
                        : plan.details!.incoming[key] || 'Not provided'}
                    </p>
                    <p className="mt-2 font-bold">
                      {plan.details!.changes.includes(key) ? 'Will update' : 'Keep unchanged'}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
          {plan.interiors.map((interior) => (
            <InteriorCard
              key={interior.key}
              interior={interior}
              choice={choice.interiors.find((item) => item.key === interior.key)!}
              previewId={preview.id}
              sourceId={plan.sourceId}
              disabled={disabled}
              onOpen={onOpen}
              onChange={(change) =>
                onChange({
                  interiors: choice.interiors.map((item) =>
                    item.key === interior.key ? { ...item, ...change } : item
                  )
                })
              }
            />
          ))}
        </div>
      )}
    </details>
  );
}
export function Base44RadarSync() {
  const [preview, setPreview] = useState<SyncPreview | null>(null);
  const [choices, setChoices] = useState<SyncChoice[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preparation, setPreparation] = useState<{
    current: string;
    completed: number;
    total: number;
  } | null>(null);
  const [confirmedPreview, setConfirmedPreview] = useState('');
  const [error, setError] = useState('');
  const [job, setJob] = useState<SyncJob | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [fullImage, setFullImage] = useState<{ url: string; title: string } | null>(null);
  const request = useRef<AbortController | null>(null);
  const running = job?.status === 'running';
  const locked = busy || !!running;
  const accept = (result: SyncPreview) => {
    setPreview(result);
    setChoices(choicesFrom(result));
    setDirty(false);
    setConfirming(false);
  };
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    const id = sessionStorage.getItem('radar-base44-sync-job');
    if (id)
      api<SyncJob>(`/jobs/${id}`)
        .then(setJob)
        .catch(() => sessionStorage.removeItem('radar-base44-sync-job'));
  }, []);
  useEffect(() => {
    if (!running || !job) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const result = await api<SyncJob>(`/jobs/${job.id}`);
        if (!stopped) {
          setJob(result);
          setError('');
        }
      } catch (err) {
        if (!stopped)
          setError(
            `${err instanceof Error ? err.message : 'Progress unavailable.'} The server job may still be running; reconnect to check its result.`
          );
      }
      if (!stopped) timer = setTimeout(poll, 1000);
    };
    timer = setTimeout(poll, 500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [job?.id, running]);
  useEffect(() => {
    if (!fullImage && !confirming) return;
    const listener = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFullImage(null);
        setConfirming(false);
      }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [fullImage, confirming]);
  const pollPreparation = async (id: string, signal: AbortSignal) => {
    while (!signal.aborted) {
      const result = await api<{
        status: string;
        current: string;
        completed: number;
        total: number;
        result?: SyncPreview;
        error?: string;
      }>(`/preparations/${id}`, undefined, signal);
      setPreparation(result);
      if (result.status === 'failed')
        throw new Error(result.error || 'Preview preparation failed.');
      if (result.status === 'completed' && result.result) {
        accept(result.result);
        return result.result;
      }
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          signal.removeEventListener('abort', abort);
          resolve();
        }, 1000);
        const abort = () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        };
        signal.addEventListener('abort', abort, { once: true });
      });
    }
  };
  const prepare = async (recompare: boolean) => {
    setBusy(true);
    setError('');
    setPreparation(null);
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const task = await api<{ id: string }>(
        '/prepare',
        recompare && preview ? { previewId: preview.id, choices } : {},
        controller.signal
      );
      return await pollPreparation(task.id, controller.signal);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError'))
        setError(err instanceof Error ? err.message : 'Comparison failed.');
    } finally {
      setBusy(false);
      setPreparation(null);
    }
  };
  const reviewAndSync = async () => {
    const reviewed = dirty ? await prepare(true) : preview;
    if (!reviewed) return;
    const selectedPlans = reviewed.plans.filter(plan => plan.selected);
    if (!selectedPlans.length) {
      setError('Select at least one floor plan to sync.');
      return;
    }
    if (selectedPlans.some(plan => plan.warnings.length || plan.interiors.some(interior => interior.selected && interior.warnings.length))) {
      setError('Resolve review warnings on selected plans or interiors before syncing.');
      return;
    }
    if (Date.parse(reviewed.expiresAt) < Date.now()) {
      setError('This preview has expired. Fetch a new comparison before syncing.');
      return;
    }
    setConfirming(true);
  };
  const confirm = async () => {
    if (!preview || dirty) return;
    setBusy(true);
    setError('');
    try {
      const result = await api<SyncJob>('/confirm', { previewId: preview.id, confirmed: true });
      setJob(result);
      setConfirmedPreview(preview.id);
      sessionStorage.setItem('radar-base44-sync-job', result.id);
      setConfirming(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start sync.');
    } finally {
      setBusy(false);
    }
  };
  const retry = async () => {
    if (!job) return;
    setBusy(true);
    setError('');
    try {
      const controller = new AbortController();
      request.current = controller;
      const task = await api<{ id: string }>(
        `/jobs/${job.id}/retry-preview`,
        {},
        controller.signal
      );
      await pollPreparation(task.id, controller.signal);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to prepare retry.');
    } finally {
      setBusy(false);
      setPreparation(null);
    }
  };
  const selected = choices.filter((choice) => choice.selected);
  const blockers =
    preview?.plans.filter(
      (plan) =>
        plan.selected &&
        (plan.warnings.length > 0 ||
          plan.interiors.some((interior) => interior.selected && interior.warnings.length > 0))
    ) || [];
  const issues = previewIssues(preview, choices);
  const failures = job?.report.events.filter(event => event.outcome === 'failed' || event.outcome === 'conflict') || [];
  const openIssue = (sourceId: string, interiorKey?: string) => {
    const plan = document.getElementById(syncPlanId(sourceId)) as HTMLDetailsElement | null;
    if (plan) plan.open = true;
    // Interior cards mount when their parent opens.
    setTimeout(() => {
      const interior = interiorKey ? document.getElementById(syncInteriorId(sourceId, interiorKey)) as HTMLDetailsElement | null : null;
      if (interior) interior.open = true;
      const target = interior || plan;
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target?.querySelector<HTMLElement>('summary')?.focus();
    }, 50);
  };
  const downloadIssues = () => {
    const blob = new Blob([JSON.stringify({ previewId: preview?.id, choicesChanged: dirty, requestError: error || undefined, issues, jobId: job?.id, failures }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'radar-sync-issues.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const onOpen = (url: string, title: string) => setFullImage({ url, title });
  return (
    <section className="p-5 rounded-2xl border border-cyan-200 dark:border-cyan-900 bg-white dark:bg-slate-900 space-y-5 text-slate-900 dark:text-white">
      <div className="flex flex-wrap justify-between items-start gap-4">
        <div>
          <h3 className="font-bold text-xl">Sync with Radar</h3>
          <p className="text-sm text-slate-500 mt-2">
            Fetch & compare → review floor plans, interiors and images → confirm → synchronize.
          </p>
        </div>
        <button
          disabled={locked}
          onClick={() => prepare(false)}
          className={`${buttonClass} bg-cyan-700 text-white`}
        >
          {busy ? 'Preparing preview…' : 'Fetch & Compare with Radar'}
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Preview downloads are temporary. Radar records and permanent photos change only after
        confirmation. Identical image content is skipped within each interior; changed NHE
        versions are appended. Manual photos are always preserved.
      </p>
      {busy && (
        <div role="status" className="text-sm">
          <p>{preparation?.current || 'Preparing comparison and verifying image contents…'}</p>
          {!!preparation?.total && (
            <>
              <progress className="w-full" value={preparation.completed} max={preparation.total} />
              <p>
                {preparation.completed} / {preparation.total} unique image downloads checked
              </p>
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="p-3 rounded-lg bg-red-50 text-red-700">
          <strong>{error}</strong>
          <span className="mt-2 block text-sm">How to resolve: {syncResolution(error)}</span>
        </p>
      )}
      {(issues.length > 0 || failures.length > 0 || error) && (
        <section aria-label="Sync issue log" className="space-y-3 rounded-xl border border-amber-300 bg-amber-50/50 p-4 dark:border-amber-800 dark:bg-amber-950/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="font-bold">Sync issue log · {issues.length} preview issues · {failures.length} sync failures</h4>
            <button type="button" onClick={downloadIssues} className={`${buttonClass} border border-amber-600`}>Download issue log</button>
          </div>
          {dirty && <p className="text-sm">Choices have changed. These messages are from the last comparison; update it to validate your fixes.</p>}
          <ul className="max-h-[32rem] space-y-3 overflow-auto" aria-label="Issues and resolutions">
            {issues.map((issue, index) => (
              <li key={index} className="rounded-lg border border-amber-200 bg-white p-3 text-sm dark:border-amber-900 dark:bg-slate-900">
                <p className="font-semibold">{issue.plan}{issue.interior ? ` → ${issue.interior}` : ''}</p>
                <p className="mt-1">{issue.message}</p>
                <p className="mt-1 text-xs font-semibold">{issue.blocking ? 'Blocks sync for this selected plan' : 'Review only — not blocking sync'}</p>
                <p className="mt-2">How to resolve: {issue.resolution}</p>
                <button type="button" onClick={() => openIssue(issue.sourceId, issue.interiorKey)} className="mt-2 font-semibold text-cyan-700 underline dark:text-cyan-300">Review {issue.interior ? 'interior' : 'floor plan'}</button>
              </li>
            ))}
            {failures.map((event, index) => (
              <li key={`failure-${index}`} className="rounded-lg border border-red-200 bg-white p-3 text-sm dark:border-red-900 dark:bg-slate-900">
                <p className="font-semibold">{event.plan}{event.interior ? ` → ${event.interior}` : ''}{event.image ? ` → ${event.image}` : ''} · {event.outcome}</p>
                <p className="mt-1">{event.message}</p>
                <p className="mt-2">How to resolve: {syncResolution(event.message)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {preview && (
        <>
          <div className="flex flex-wrap gap-3 items-center">
            <span className="text-sm">
              {preview.plans.length} floor plans · {selected.length} selected · preview expires{' '}
              {new Date(preview.expiresAt).toLocaleTimeString()}
            </span>
            <button
              disabled={locked}
              onClick={() => prepare(true)}
              className={`${buttonClass} border border-cyan-600 text-cyan-700 dark:text-cyan-300`}
            >
              {dirty ? 'Update comparison with my choices' : 'Recheck images & comparison'}
            </button>
          </div>
          {dirty && (
            <p className="text-sm text-amber-700">
              Your choices have changed. Sync with Radar will update the comparison with your choices before asking you to confirm.
            </p>
          )}
          {!preview.plans.length && <p>No NHE floor plans were returned.</p>}
          {preview.plans.map((plan) => (
            <PlanCard
              key={plan.sourceId}
              plan={plan}
              choice={choices.find((choice) => choice.sourceId === plan.sourceId)!}
              preview={preview}
              disabled={locked}
              onOpen={onOpen}
              onChange={(change) => {
                setChoices((previous) =>
                  previous.map((choice) =>
                    choice.sourceId === plan.sourceId ? { ...choice, ...change } : choice
                  )
                );
                setDirty(true);
              }}
            />
          ))}
          {!!blockers.length && (
            <p className="text-sm text-amber-700">
              Resolve review warnings on selected plans or deselect those plans/interiors, then
              update the comparison.
            </p>
          )}
          <button
            disabled={
              locked ||
              !selected.length ||
              (!dirty && blockers.length > 0) ||
              Date.parse(preview.expiresAt) < Date.now() ||
              (!dirty && confirmedPreview === preview.id)
            }
            onClick={reviewAndSync}
            className={`${buttonClass} bg-emerald-600 text-white`}
          >
            Sync with Radar
          </button>
        </>
      )}
      {job && (
        <section
          className="p-4 border border-slate-300 dark:border-slate-700 rounded-xl space-y-3"
          aria-live="polite"
        >
          <h4 className="font-bold">
            {job.status === 'running'
              ? 'Sync in progress'
              : job.status === 'interrupted'
                ? 'Sync interrupted — prepare a retry'
                : 'Sync results'}
          </h4>
          <p className="text-sm">{job.report.current}</p>
          <progress
            className="w-full"
            value={Math.min(job.report.processed, job.report.total)}
            max={Math.max(1, job.report.total)}
          />
          <p className="text-sm">
            {job.report.processed} / {job.report.total} images processed
          </p>
          <div className="flex flex-wrap gap-4 text-sm">
            <span>{job.report.createdPlans} floor plans created</span>
            <span>{job.report.updatedModels || 0} model details updated</span>
            <span>{job.report.createdInteriors} interiors created</span>
            <span>{job.report.imported} images imported</span>
            <span>{job.report.skipped} items skipped</span>
            <span className="text-red-600">{job.report.failures} failures/conflicts</span>
          </div>
          {job.status !== 'running' &&
            (job.report.failures > 0 || job.status === 'interrupted') && (
              <button
                disabled={busy}
                onClick={retry}
                className={`${buttonClass} bg-cyan-700 text-white`}
              >
                Prepare retry for failed items
              </button>
            )}
          <details>
            <summary className="cursor-pointer font-bold text-sm">
              Detailed results ({job.report.events.length})
            </summary>
            <div className="overflow-auto max-h-96 mt-3">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr>
                    {['Floor plan', 'Interior', 'Image', 'Result', 'Details'].map((title) => (
                      <th key={title} className="p-2">
                        {title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {job.report.events.map((event, index) => (
                    <tr key={index} className="border-t border-slate-200 dark:border-slate-700">
                      <td className="p-2">{event.plan}</td>
                      <td className="p-2">{event.interior || '—'}</td>
                      <td className="p-2">{event.image || '—'}</td>
                      <td className="p-2">{event.outcome}</td>
                      <td className="p-2">{event.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <button
            className="text-xs underline"
            onClick={() => {
              const blob = new Blob([JSON.stringify(job, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const anchor = document.createElement('a');
              anchor.href = url;
              anchor.download = `radar-sync-${job.id}.json`;
              anchor.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            Download report
          </button>
        </section>
      )}
      {confirming && (
        <div className="fixed inset-0 z-[11000] bg-black/70 flex items-center justify-center p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sync-confirm-title"
            className="max-w-lg p-6 rounded-2xl bg-white dark:bg-slate-900 space-y-4"
          >
            <h3 id="sync-confirm-title" className="text-xl font-bold">
              Confirm Radar synchronization
            </h3>
            <p>
              {selected.length} floor plans selected, including{' '}
              {selected.filter((choice) => !choice.targetId && choice.create).length} new floor
              plans. Reviewed starting prices, floor plans and virtual-tour links will sync for selected models. Only selected interiors will import photos.
            </p>
            <p className="text-sm text-slate-500">
              Existing photos remain intact. Changed images are appended. Failed downloads will be
              reported for retry. The server will revalidate source records and Radar matches before
              saving.
            </p>
            <div className="flex gap-3">
              <button
                autoFocus
                disabled={busy}
                className={`${buttonClass} border`}
                onClick={() => setConfirming(false)}
              >
                Back to review
              </button>
              <button
                disabled={busy}
                className={`${buttonClass} bg-emerald-600 text-white`}
                onClick={confirm}
              >
                Confirm & Sync with Radar
              </button>
            </div>
          </div>
        </div>
      )}
      {fullImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={fullImage.title}
          className="fixed inset-0 z-[12000] bg-black/95 flex flex-col items-center justify-center p-4"
        >
          <button
            autoFocus
            onClick={() => setFullImage(null)}
            className="text-white px-4 py-2 self-end"
          >
            Close image
          </button>
          <img
            src={fullImage.url}
            alt={fullImage.title}
            className="max-h-[85vh] max-w-full object-contain"
          />
          <p className="text-white text-sm mt-2">{fullImage.title}</p>
        </div>
      )}
    </section>
  );
}
