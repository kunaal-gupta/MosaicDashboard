import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Bath,
  BedDouble,
  FileText,
  Home,
  Play,
  Ruler,
  Search
} from 'lucide-react';
import type { PublicModel } from '../backend/services/modelCatalogue';
import { ListingGallery } from './ListingGallery';
import { normalizeMediaName } from './api/useListingGallery';
const price = (value: number | null) =>
  value && value > 0 ? `$${value.toLocaleString('en-CA')}` : 'Price on request';
const inputClass =
  'rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white';
export function ModelsCatalogue({
  selectedModel,
  onSelectModel
}: {
  selectedModel?: string;
  onSelectModel: (id?: string) => void;
}) {
  const [models, setModels] = useState<PublicModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [sort, setSort] = useState('name');
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch('/api/models', { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !Array.isArray(result))
          throw new Error(result?.error || 'Unable to load models.');
        return result;
      })
      .then(setModels)
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);
  const selected = models.find(
    (model) =>
      model.id === selectedModel ||
      normalizeMediaName(model.name) === normalizeMediaName(selectedModel || '')
  );
  const filtered = useMemo(
    () =>
      models
        .filter(
          (model) =>
            (!search ||
              [
                model.name,
                model.buildingType,
                model.propertyStyle,
                ...model.media.galleries.map((group) => group.title)
              ].some((value) =>
                normalizeMediaName(value || '').includes(normalizeMediaName(search))
              )) &&
            (!bedrooms || (model.beds || 0) >= Number(bedrooms))
        )
        .sort((a, b) =>
          sort === 'price'
            ? (a.startingPrice && a.startingPrice > 0 ? a.startingPrice : Infinity) -
                (b.startingPrice && b.startingPrice > 0 ? b.startingPrice : Infinity) ||
              a.name.localeCompare(b.name)
            : sort === 'size'
              ? (b.size || 0) - (a.size || 0)
              : a.name.localeCompare(b.name)
        ),
    [models, search, bedrooms, sort]
  );
  const actions = (model: PublicModel) => (
    <div className="flex flex-wrap gap-2">
      {model.media.floorPlanUrl && (
        <a
          href={model.media.floorPlanUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700"
        >
          <FileText size={14} /> Floor plan <ArrowUpRight size={12} />
        </a>
      )}
      {model.media.tourUrl && (
        <a
          href={model.media.tourUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-700 dark:border-emerald-800 dark:text-emerald-300"
        >
          <Play size={14} /> Virtual tour <ArrowUpRight size={12} />
        </a>
      )}
    </div>
  );
  if (loading)
    return (
      <div role="status" className="mx-auto max-w-7xl p-8 text-slate-600 dark:text-slate-300">
        Loading home models…
      </div>
    );
  if (error)
    return (
      <div className="mx-auto max-w-xl p-8 text-slate-900 dark:text-white">
        <p role="alert">{error}</p>
        <button
          onClick={() => setRevision((value) => value + 1)}
          className="mt-4 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white"
        >
          Try again
        </button>
      </div>
    );
  if (selectedModel && !selected)
    return (
      <div className="mx-auto max-w-xl p-8 text-slate-900 dark:text-white">
        <h1 className="font-serif text-2xl font-bold">Model not found</h1>
        <button onClick={() => onSelectModel()} className="mt-4 text-sm font-bold text-emerald-700">
          Browse all models
        </button>
      </div>
    );
  if (selected)
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 dark:bg-slate-950 dark:text-white sm:px-8">
        <main className="mx-auto max-w-7xl">
          <button
            onClick={() => onSelectModel()}
            className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-slate-500 dark:text-slate-300"
          >
            <ArrowLeft size={16} /> All models
          </button>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Home models
              </p>
              <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">{selected.name}</h1>
              <p className="mt-2 text-sm text-slate-500">
                {[selected.buildingType, selected.propertyStyle].filter(Boolean).join(' · ')}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Starting from</p>
              <p className="mt-1 font-serif text-3xl font-bold">{price(selected.startingPrice)}</p>
            </div>
          </div>
          <ListingGallery
            key={selected.id}
            model={selected.name}
            address={`${selected.name} model`}
            media={selected.media}
          />
          <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
              <h2 className="font-serif text-xl font-bold">Model specifications</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                {[
                  ['Bedrooms', selected.beds],
                  ['Bathrooms', selected.baths],
                  [
                    'Living area',
                    selected.size ? `${selected.size.toLocaleString()} sq. ft.` : null
                  ],
                  ['Garage', selected.garage],
                  ['Flooring', selected.flooring],
                  ['Basement', selected.basement]
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-4 border-b border-slate-100 py-3 text-sm dark:border-slate-800"
                  >
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="max-w-[60%] text-right font-semibold">
                      {value ?? 'Ask for details'}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
            <aside className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
              <h2 className="font-serif text-lg font-bold">Explore the layout</h2>
              <p className="mb-5 mt-2 text-sm leading-6 text-slate-500">
                Review the floor plan and take a virtual tour when available.
              </p>
              {actions(selected)}
              {!selected.media.tourUrl && !selected.media.floorPlanUrl && (
                <p className="text-sm text-slate-500">
                  Plans and tours will appear when available.
                </p>
              )}
              <p className="mt-5 text-xs leading-6 text-slate-400">
                Starting prices are for the model. Lot, upgrades, finishes and availability can
                affect final pricing. Confirm the details for your chosen home.
              </p>
            </aside>
          </div>
        </main>
      </div>
    );
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-7 text-slate-900 dark:bg-slate-950 dark:text-white sm:px-8">
      <main className="mx-auto max-w-7xl">
        <header className="mb-7">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Find a layout that fits
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">
            Explore our home models
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500 dark:text-slate-400">
            Compare layouts, browse interior options and review starting prices. Open a floor plan
            or take a virtual tour to get a better feel for each model.
          </p>
        </header>
        <div className="mb-6 flex flex-wrap gap-3">
          <label className="relative min-w-[200px] flex-1">
            <Search size={17} className="absolute left-3 top-3.5 text-slate-400" />
            <input
              aria-label="Search models"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search models or interiors"
              className={`${inputClass} w-full pl-10`}
            />
          </label>
          <select
            aria-label="Minimum model bedrooms"
            value={bedrooms}
            onChange={(event) => setBedrooms(event.target.value)}
            className={inputClass}
          >
            <option value="">Any bedrooms</option>
            {[1, 2, 3, 4, 5].map((count) => (
              <option key={count} value={count}>
                {count}+ bedrooms
              </option>
            ))}
          </select>
          <select
            aria-label="Sort models"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            className={inputClass}
          >
            <option value="name">Model name</option>
            <option value="price">Starting price: low to high</option>
            <option value="size">Living area: largest first</option>
          </select>
        </div>
        <p role="status" className="mb-5 text-xs text-slate-500">
          {filtered.length} {filtered.length === 1 ? 'model' : 'models'}
        </p>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((model) => (
            <article
              key={model.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-lg dark:border-slate-700 dark:bg-slate-800"
            >
              <ListingGallery
                compact
                model={model.name}
                address={`${model.name} model`}
                media={model.media}
                onPhotoClick={() => onSelectModel(model.id)}
              />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl font-bold">{model.name}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {[model.buildingType, model.propertyStyle].filter(Boolean).join(' · ') ||
                      'Home model'}
                  </p>
                </div>
                <Home size={20} className="shrink-0 text-emerald-600" />
              </div>
              <div className="my-4 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <BedDouble size={15} />
                  {model.beds ?? '—'} beds
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Bath size={15} />
                  {model.baths ?? '—'} baths
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Ruler size={15} />
                  {model.size?.toLocaleString() || '—'} sq. ft.
                </span>
              </div>
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">
                    Starting from
                  </p>
                  <p className="mt-1 font-serif text-xl font-bold">{price(model.startingPrice)}</p>
                </div>
                <p className="text-xs text-slate-400">
                  {model.media.galleries.filter((group) => group.kind === 'interior').length}{' '}
                  {model.media.galleries.filter((group) => group.kind === 'interior').length === 1 ? 'interior' : 'interiors'}
                </p>
              </div>
              {actions(model)}
              <button
                onClick={() => onSelectModel(model.id)}
                className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white transition hover:bg-emerald-800 dark:bg-white dark:text-slate-900"
              >
                Explore model
              </button>
            </article>
          ))}
        </div>
        {!filtered.length && (
          <p className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
            {models.length
              ? 'No models match your search. Try another name or bedroom count.'
              : 'Models will appear once they are added to the Radar catalogue.'}
          </p>
        )}
      </main>
    </div>
  );
}
