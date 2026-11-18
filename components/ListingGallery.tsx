import { CarouselLoader } from './CarouselLoader';
import { preloadPhotos } from './utils/photoPreload';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Camera, Expand, Home, X } from 'lucide-react';
import type { ListingMedia } from './api/useListingGallery';
import { normalizeMediaName, useListingGallery } from './api/useListingGallery';

export const listingThumbnail = (url: string, width: 480 | 960 | 1600 = 960) =>
  `/api/inventory/photo?${new URLSearchParams({ file: url, width: String(width) })}`;
export function GalleryImage({
  src,
  width,
  alt,
  eager = false,
  className = '',
  showLoader=false
}: {
  src: string;
  width: 480 | 960 | 1600;
  alt: string;
  eager?: boolean;
  className?: string;
  showLoader?:boolean;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [nearViewport,setNearViewport] = useState(eager);
  const key = `${src}:${width}`;
  const [failure,setFailure] = useState({key:'',count:0});
  const fallback = failure.key === key ? failure.count : 0;
  const requestKey=`${key}:${fallback}`;
  const [loadedKey,setLoadedKey]=useState('');
  const ready=loadedKey===requestKey;
  useEffect(() => {
    if (eager || nearViewport) return;
    const element=imageRef.current;
    if (!element || typeof IntersectionObserver==='undefined') {setNearViewport(true);return;}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){setNearViewport(true);observer.disconnect();}
    },{rootMargin:'160px'});
    observer.observe(element);
    return ()=>observer.disconnect();
  },[eager,nearViewport]);
  if (fallback > 1)
    return (
      <div className={`flex items-center justify-center bg-slate-800 text-slate-300 ${className}`}>
        <span className="flex items-center gap-2 text-sm">
          <Camera size={18} /> Photo unavailable
        </span>
      </div>
    );
  return (
    <span className={`relative block overflow-hidden ${className}`} aria-busy={showLoader&&!ready}>
    {showLoader&&!ready&&<CarouselLoader compact={width===480}/>}
    <img
      ref={imageRef}
      src={eager || nearViewport ? (fallback ? src : listingThumbnail(src, width)) : undefined}
      alt={alt}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={showLoader?'high':'auto'}
      onLoad={event=>{const img=event.currentTarget;if(img.decode)img.decode().catch(()=>{}).then(()=>setLoadedKey(requestKey));else setLoadedKey(requestKey);}}
      onError={() => setFailure(previous=>({key,count:previous.key===key?previous.count+1:1}))}
      className={`h-full w-full ${className.includes('object-contain')?'object-contain':'object-cover'}`}
    />
    </span>
  );
}
export function ListingGallery({
  model,
  interior,
  address = 'Property',
  compact = false,
  inset = false,
  onPhotoClick,
  photoHref,
  media: suppliedMedia,
  builderName,
  modelHref
}: {
  model?: string | null;
  interior?: string | null;
  address?: string;
  compact?: boolean;
  inset?: boolean;
  onPhotoClick?: () => void;
  photoHref?: string;
  media?: ListingMedia;
  builderName?: string | null;
  modelHref?: string;
}) {
  const galleryElement=useRef<HTMLElement>(null);
  const [nearViewport,setNearViewport]=useState(!compact);
  useEffect(()=>{
    if(nearViewport)return;
    const element=galleryElement.current;
    if(!element || typeof IntersectionObserver==='undefined'){setNearViewport(true);return;}
    const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){setNearViewport(true);observer.disconnect();}},{rootMargin:'300px'});
    observer.observe(element);
    return ()=>observer.disconnect();
  },[nearViewport]);
  const modelOnly = normalizeMediaName(builderName || '') === 'happy planet homes';
  const remote = useListingGallery(suppliedMedia ? null : model, interior, builderName);
  const data = suppliedMedia || remote.data;
  const { loading, error, reload } = remote;
  const [filter, setFilter] = useState('all');
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; start: number; moved: boolean } | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const suppressClick = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const indexRef = useRef(index);
  indexRef.current = index;
  const targetRef = useRef<number | null>(null);
  const galleries = data?.galleries || [];
  const preloadUrls=useMemo(()=>data?.galleries.flatMap(group=>group.photos.map(url=>listingThumbnail(url,compact?480:960))) || [],[data,compact]);
  useEffect(()=>preloadPhotos(preloadUrls),[preloadUrls]);
  const photos = useMemo(() => {
    const groups = filter === 'all' ? galleries : galleries.filter((group) => group.id === filter);
    const seen = new Set<string>();
    return groups.flatMap((group) =>
      group.photos
        .filter((url) => {
          if (seen.has(url)) return false;
          seen.add(url);
          return true;
        })
        .map((url) => ({ url, label: group.title }))
    );
  }, [data, filter]);


  useEffect(() => {
    const matching = data?.galleries.find(
      (group) => !modelOnly && interior && normalizeMediaName(group.title) === normalizeMediaName(interior)
    );
    targetRef.current = null;
    setFilter(matching?.id || 'all');
    setIndex(0);
    if (scroller.current) scroller.current.scrollLeft = 0;
  }, [data, interior, modelOnly]);
  const go = (position: number) => {
    if (!photos.length) return;
    const next = (position + photos.length) % photos.length;
    targetRef.current = next;
    setIndex(next);
    scroller.current?.scrollTo({
      left: next * scroller.current.clientWidth,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    });
  };
  const current = photos[index] || photos[0];
  const navigate = useRef(go);
  navigate.current = go;

  // Advance compact property-card galleries every 3 seconds.
  // Reuse go() so autoplay has the same smooth scrolling as the arrow buttons.
  useEffect(() => {
    if (!compact || !nearViewport || viewer || photos.length < 2) return;

    const interval = window.setInterval(() => {
      if (!document.hidden) {
        navigate.current(indexRef.current + 1);
      }
    }, 3000);

    return () => window.clearInterval(interval);
  }, [compact, nearViewport, viewer, photos.length]);
  useEffect(() => {
    if (!viewer) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setViewer(false);
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        navigate.current(indexRef.current + 1);
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        navigate.current(indexRef.current - 1);
      }
      if (event.key === 'Tab') {
        const controls = [
          ...(document
            .querySelector('[data-listing-viewer]')
            ?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href]') || [])
        ];
        const first = controls[0],
          last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', key);
      trigger.current?.focus();
    };
  }, [viewer]);
  useEffect(() => {
    const element = scroller.current;
    if (!element || !photos.length) return;
    const observer = new ResizeObserver(() => {
      element.scrollTo({ left: indexRef.current * element.clientWidth, behavior: 'auto' });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [photos.length]);
  const finishDrag = (element: HTMLDivElement) => {
    if (drag.current?.moved) {
      element.style.scrollSnapType = '';
      suppressClick.current = true;
      go(Math.round(element.scrollLeft / Math.max(1, element.clientWidth)));
    }
    drag.current = null;
  };
  const PhotoTrigger = photoHref ? 'a' : 'button';
  const open = (event: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
    if (photoHref) {
      event.stopPropagation();
      if (suppressClick.current || !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) {
        event.preventDefault();
      } else {
        return;
      }
    }
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (compact && onPhotoClick) onPhotoClick();
    else {
      trigger.current = event.currentTarget;
      setViewer(true);
    }
  };
  const selectFilter = (id: string) => {
    targetRef.current = null;
    setFilter(id);
    setIndex(0);
    scroller.current?.scrollTo({ left: 0, behavior: 'auto' });
  };
  return (
    <section
      ref={galleryElement}
      aria-label={`${address} model gallery`}
      aria-roledescription="carousel"
      className={
        compact
          ? inset ? 'relative overflow-hidden rounded-lg bg-slate-900' : 'relative -mx-4 -mt-4 mb-4 overflow-hidden rounded-t-2xl bg-slate-900'
          : 'overflow-hidden rounded-[1.75rem] bg-slate-950 shadow-xl shadow-slate-900/10'
      }
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (viewer) return;
        event.stopPropagation();
        if (!viewer && photos.length > 1 && ['ArrowRight', 'ArrowLeft'].includes(event.key)) {
          event.preventDefault();
          go(index + (event.key === 'ArrowRight' ? 1 : -1));
        }
      }}
    >
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="text-white">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">
              A closer look
            </p>
            <h2 className="mt-1 text-lg font-semibold">
              {modelHref ? <a href={modelHref} target="_blank" rel="noopener noreferrer" className="hover:text-emerald-200 hover:underline">{model
                ? !suppliedMedia && interior
                  ? `${model} · ${interior} interior`
                  : `${model} model gallery`
                : 'Home gallery'}</a> : (model
                ? !suppliedMedia && interior
                  ? `${model} · ${interior} interior`
                  : `${model} model gallery`
                : 'Home gallery')}
            </h2>
          </div>
        </div>
      )}
      <div
        className={`relative w-full overflow-hidden ${compact ? 'aspect-[16/10]' : 'aspect-[4/3] sm:aspect-[16/7] sm:max-h-[440px]'}`}
      >
        {!photos.length ? (
          <div
            onClick={(event) => {
              if (!photoHref && compact && onPhotoClick && !(event.target as HTMLElement).closest('button,a'))
                onPhotoClick();
            }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(ellipse_at_top_right,#164e45,transparent_60%),linear-gradient(135deg,#0f172a,#172d31)] px-6 text-center"
          >
            {photoHref && (
              <a href={photoHref} onClick={open} aria-label={`View ${address}`} className="absolute inset-0" />
            )}
            {loading && nearViewport && <CarouselLoader compact={compact} />}
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
              <Home className="h-8 w-8 text-emerald-200/70" strokeWidth={1.25} />
            </div>
            <p className="font-medium text-slate-200">
              {loading
                ? 'Loading the gallery…'
                : error
                  ? 'Photos temporarily unavailable'
                  : suppliedMedia
                    ? 'Photography coming soon'
                    : !modelOnly && !interior
                      ? 'Interior package not specified'
                      : modelOnly ? 'Matching model photos coming soon' : 'Matching interior photos coming soon'}
            </p>
            {!compact && (
              <p className="max-w-sm text-xs leading-5 text-slate-400">
                {loading
                  ? 'Finding available model and interior photos.'
                  : modelOnly ? 'Property photos are shown for the matching home model.' : 'Property photos are shown only for the matching model and interior package. Ask us to confirm the package for this home.'}
              </p>
            )}
            {!loading && !error && !suppliedMedia && model && (
              <a
                href={`/models?${new URLSearchParams({ model })}`}
                className="relative rounded-full border border-white/20 px-4 py-2 text-xs font-bold text-white"
              >
                Browse model interiors
              </a>
            )}
            {error && (
              <button
                type="button"
                onClick={reload}
                className="relative rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white"
              >
                Retry photos
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              ref={scroller}
              className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              tabIndex={0}
              aria-label="Photo slides. Use left and right arrow keys to browse."
              onScroll={(event) => {
                const element = event.currentTarget;
                if (element.clientWidth) {
                  const position = Math.min(
                    photos.length - 1,
                    Math.round(element.scrollLeft / element.clientWidth)
                  );
                  if (targetRef.current === null || position === targetRef.current)
                    setIndex(position);
                  if (position === targetRef.current) targetRef.current = null;
                }
              }}
              onPointerDown={(event) => {
                targetRef.current = null;
                suppressClick.current = false;
                if (event.pointerType === 'mouse') {
                  drag.current = {
                    x: event.clientX,
                    start: event.currentTarget.scrollLeft,
                    moved: false
                  };
                  event.currentTarget.style.scrollSnapType = 'none';
                }
              }}
              onPointerMove={(event) => {
                const state = drag.current;
                if (!state || event.pointerType !== 'mouse' || event.buttons !== 1) return;
                const distance = event.clientX - state.x;
                if (Math.abs(distance) > 6) {
                  state.moved = true;
                  event.currentTarget.scrollLeft = state.start - distance;
                  event.preventDefault();
                }
              }}
              onPointerUp={(event) => {
                event.currentTarget.style.scrollSnapType = '';
                finishDrag(event.currentTarget);
              }}
              onPointerLeave={(event) => {
                event.currentTarget.style.scrollSnapType = '';
                if (drag.current) finishDrag(event.currentTarget);
              }}
              onPointerCancel={(event) => {
                event.currentTarget.style.scrollSnapType = '';
                drag.current = null;
              }}
            >
              {photos.map((photo, position) => (
                <PhotoTrigger
                  key={photo.url}
                  href={photoHref}
                  type={photoHref ? undefined : 'button'}
                  draggable={photoHref ? false : undefined}
                  tabIndex={position === index ? 0 : -1}
                  onClick={open}
                  aria-label={
                    compact
                      ? `View ${address}`
                      : `Open ${photo.label} photo ${position + 1} full size`
                  }
                  className="relative h-full w-full shrink-0 snap-center cursor-grab overflow-hidden active:cursor-grabbing"
                >
                  {position === index || position === (index + 1) % photos.length || position === (index - 1 + photos.length) % photos.length ? (
                    <GalleryImage
                      src={photo.url}
                      width={compact ? 480 : 960}
                      alt={`${model || address} · ${photo.label} · photo ${position + 1}`}
                      eager={nearViewport}
                      showLoader={position===index && nearViewport}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full bg-slate-900" />
                  )}
                </PhotoTrigger>
              ))}
            </div>
            <div className={`pointer-events-none absolute inset-x-0 bottom-0 ${inset ? "h-8" : "h-28"} bg-gradient-to-t from-black/65 to-transparent`} />
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => go(index - 1)}
                  aria-label="Previous photo"
                  className={`absolute ${inset ? "left-1 h-6 w-6" : "left-3 h-9 w-9"} top-1/2 flex -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-white/90 text-slate-900 shadow transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400`}
                >
                  <ArrowLeft size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => go(index + 1)}
                  aria-label="Next photo"
                  className={`absolute ${inset ? "right-1 h-6 w-6" : "right-3 h-9 w-9"} top-1/2 flex -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-white/90 text-slate-900 shadow transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400`}
                >
                  <ArrowRight size={17} />
                </button>
              </>
            )}
            {!compact && (
              <button
                type="button"
                onClick={(event) => {
                  trigger.current = event.currentTarget;
                  setViewer(true);
                }}
                aria-label="Open full-screen gallery"
                className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-white/95 px-4 py-2.5 text-xs font-bold text-slate-900 shadow"
              >
                <Expand size={15} /> View gallery
              </button>
            )}
          </>
        )}
      </div>
      {!compact && (!!photos.length || !!suppliedMedia?.galleries.length) && (
        <div className="space-y-3 px-4 py-4 sm:px-6">
          {suppliedMedia && (
            <div
              className="flex gap-2 overflow-x-auto pb-1"
              aria-label="Filter gallery by interior"
            >
              {[{ id: 'all', title: 'All photos' }, ...galleries].map((group) => (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={filter === group.id}
                  onClick={() => selectFilter(group.id)}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition ${filter === group.id ? 'bg-white text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'}`}
                >
                  {group.title}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Choose a gallery photo">
            {photos.map((photo, position) => (
              <button
                key={photo.url}
                type="button"
                onClick={() => go(position)}
                aria-label={`Go to photo ${position + 1}`}
                aria-current={position === index ? 'true' : undefined}
                className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition ${position === index ? 'border-emerald-400 opacity-100' : 'border-transparent opacity-50 hover:opacity-100'}`}
              >
                <GalleryImage
                  src={photo.url}
                  width={480}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
          <p className="text-[11px] leading-5 text-slate-400">
            Model and interior inspiration. Layout, finishes and features may vary from this
            specific property.
          </p>
        </div>
      )}
      {viewer &&
        current &&
        createPortal(
          <div
            data-listing-viewer
            role="dialog"
            aria-modal="true"
            aria-label={`${model || address} photo gallery`}
            className="fixed inset-0 z-[15000] flex flex-col bg-slate-950 text-white"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold">{address}</h2>
                <p className="mt-1 text-xs text-slate-400">
                  {current.label}
                </p>
              </div>
              <button
                ref={closeButton}
                type="button"
                onClick={() => setViewer(false)}
                aria-label="Close gallery"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
              >
                <X size={20} />
              </button>
            </div>
            <div
              onTouchStart={(event) => {
                touch.current =
                  event.touches.length === 1
                    ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
                    : null;
              }}
              onTouchEnd={(event) => {
                if (!touch.current || event.touches.length) return;
                const point = event.changedTouches[0];
                const dx = point.clientX - touch.current.x;
                const dy = point.clientY - touch.current.y;
                touch.current = null;
                if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4)
                  go(index + (dx < 0 ? 1 : -1));
              }}
              className="relative flex min-h-0 flex-1 items-center justify-center px-12 py-4 sm:px-20"
            >
              <GalleryImage
                src={current.url}
                width={1600}
                showLoader
                alt={`${model || address} ${current.label} photo ${index + 1}`}
                eager
                className="max-h-full max-w-full object-contain"
              />
              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous full-size photo"
                    onClick={() => go(index - 1)}
                    className="absolute left-3 rounded-full bg-white/10 p-3 hover:bg-white/20"
                  >
                    <ArrowLeft size={20} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next full-size photo"
                    onClick={() => go(index + 1)}
                    className="absolute right-3 rounded-full bg-white/10 p-3 hover:bg-white/20"
                  >
                    <ArrowRight size={20} />
                  </button>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-4">
              <p className="text-xs text-slate-400">
                Model photography · finishes may vary. Use ← → to browse, Esc to close.
              </p>
              <a
                href={current.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-emerald-300"
              >
                Open original image ↗
              </a>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}

