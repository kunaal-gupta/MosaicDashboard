import React from "react";
import { Camera } from "lucide-react";
export function CarouselLoader({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="status"
      aria-label="Loading photo"
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white"
    >
      <div className="flex flex-col items-center gap-3">
        <span className="relative flex h-12 w-12 items-center justify-center">
          <span className="absolute inset-0 rounded-full border-2 border-white/15 border-t-emerald-300 motion-safe:animate-spin" />
          <Camera className="h-5 w-5 text-emerald-200" />
        </span>
        <span
          className={`font-medium tracking-wide text-slate-200 ${compact ? "text-xs" : "text-sm"}`}
        >
          Loading photo…
        </span>
      </div>
    </div>
  );
}
