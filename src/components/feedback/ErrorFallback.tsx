'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface ErrorFallbackProps {
  title?: string;
  description?: string;
  error?: Error & { digest?: string };
  reset?: () => void;
  homeHref?: string;
  homeLabel?: string;
}

/**
 * Shared, safe error UI. Never renders raw error messages or stack traces.
 */
export function ErrorFallback({
  title = 'Something went wrong',
  description = 'An unexpected error occurred while loading this page. Please try again.',
  error,
  reset,
  homeHref = '/dashboard',
  homeLabel = 'Back to dashboard',
}: ErrorFallbackProps) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
        <AlertTriangle className="h-7 w-7" />
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h1>
        <p className="mx-auto max-w-md text-sm text-slate-500 dark:text-slate-400">{description}</p>
        {error?.digest && (
          <p className="text-xs text-slate-400 dark:text-slate-500">Reference: {error.digest}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {reset && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:from-purple-700 hover:to-indigo-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2"
          >
            <RotateCcw className="h-4 w-4" />
            Try again
          </button>
        )}
        <Link
          href={homeHref}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white/50 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-purple-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Home className="h-4 w-4" />
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}

export default ErrorFallback;
