import React, { useEffect, useRef, useState } from 'react';

/** Renders long result lists in batches, adding more as the end scrolls near. */
export function BatchedList<T>({ items, batchSize = 24, renderItem }: {
  items: T[];
  batchSize?: number;
  renderItem: (item: T) => React.ReactNode;
}) {
  const [limit, setLimit] = useState(batchSize);
  const endRef = useRef<HTMLDivElement>(null);
  const hasMore = limit < items.length;

  useEffect(() => {
    const end = endRef.current;
    if (!end || !hasMore) return;
    // Re-created per batch, so it fires again if the end is still in view.
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setLimit((value) => value + batchSize); },
      { rootMargin: '800px' },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [hasMore, limit, batchSize]);

  return (
    <>
      {items.slice(0, limit).map(renderItem)}
      {hasMore && <div ref={endRef} className="py-4 text-center text-xs font-semibold text-slate-400">Loading more homes…</div>}
    </>
  );
}
