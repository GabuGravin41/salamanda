'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Salamanda route error boundary:', error);
  }, [error]);

  return (
    <div className="min-h-[50vh] flex items-center justify-center px-4 py-12">
      <div className="bg-card border border-border rounded-lg p-6 sm:p-8 max-w-md w-full space-y-4 text-center shadow-sm">
        <div className="mx-auto w-10 h-10 rounded-full bg-danger-soft text-danger flex items-center justify-center">
          <AlertTriangle size={18} />
        </div>
        <div className="space-y-1.5">
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            Salamanda Dispatch · Service Interruption
          </p>
          <h1 className="text-lg font-semibold text-foreground">
            Unable to load this market view
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            A temporary data or rendering error occurred while loading this page. You can retry the
            request or return to the main dispatch.
          </p>
          {error.digest && (
            <p className="text-[10px] font-mono text-muted-foreground pt-1">
              Reference: {error.digest}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 rounded bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
          >
            <RotateCcw size={13} />
            Retry
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
          >
            <Home size={13} />
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
