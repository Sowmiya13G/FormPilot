'use client';

import { useEffect } from 'react';
import ErrorFallback from '@/components/feedback/ErrorFallback';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[admin] Route error:', error);
  }, [error]);

  return (
    <ErrorFallback
      title="This section could not be loaded"
      description="Something went wrong while loading this admin page. You can retry or return to the dashboard."
      error={error}
      reset={reset}
      homeHref="/dashboard"
      homeLabel="Back to dashboard"
    />
  );
}
