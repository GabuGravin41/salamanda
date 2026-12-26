import React from 'react';

export default function Loading() {
  return (
    <div
      className="space-y-6 animate-pulse"
      aria-busy="true"
      aria-label="Loading Salamanda dispatch"
    >
      {/* Masthead skeleton */}
      <div className="space-y-3 border-b border-border pb-5">
        <div className="h-3 w-48 rounded bg-muted" />
        <div className="h-8 w-80 max-w-full rounded bg-muted" />
        <div className="h-3.5 w-[520px] max-w-full rounded bg-muted/80" />
      </div>

      {/* KPI Strip skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-card border border-border rounded-lg p-5 space-y-2.5"
          >
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="h-7 w-28 rounded bg-muted" />
            <div className="h-2.5 w-36 rounded bg-muted/70" />
          </div>
        ))}
      </div>

      {/* Primary Table / Card Panel skeleton */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="p-5 border-b border-border flex items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-4 w-48 rounded bg-muted" />
            <div className="h-3 w-72 max-w-full rounded bg-muted/70" />
          </div>
          <div className="h-8 w-32 rounded bg-muted hidden sm:block" />
        </div>
        <div className="divide-y divide-border">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="px-5 py-3.5 flex items-center justify-between gap-4"
            >
              <div className="h-3.5 w-32 rounded bg-muted" />
              <div className="h-3.5 w-44 rounded bg-muted/70 hidden sm:block" />
              <div className="h-3.5 w-20 rounded bg-muted" />
              <div className="h-3.5 w-24 rounded bg-muted/80" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
