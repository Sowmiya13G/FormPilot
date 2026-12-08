'use client';

import { useEffect } from 'react';

/**
 * Last-resort boundary. It replaces the root layout, so it renders its own
 * html/body and uses inline styles to avoid depending on global CSS.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[app] Global error:', error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
          background: '#f8fafc',
          color: '#0f172a',
        }}
      >
        <div style={{ maxWidth: '32rem', textAlign: 'center' }}>
          <div
            style={{
              margin: '0 auto 1.5rem',
              height: '3.5rem',
              width: '3.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '1rem',
              background: '#ffe4e6',
              color: '#e11d48',
              fontSize: '1.75rem',
              fontWeight: 700,
            }}
            aria-hidden="true"
          >
            !
          </div>
          <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.5rem', fontWeight: 700 }}>
            Something went wrong
          </h1>
          <p style={{ margin: '0 0 1.5rem', fontSize: '0.875rem', lineHeight: 1.6, color: '#64748b' }}>
            The application encountered an unexpected error. Please reload the page to try again.
          </p>
          {error?.digest && (
            <p style={{ margin: '0 0 1.5rem', fontSize: '0.75rem', color: '#94a3b8' }}>
              Reference: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={reset}
            style={{
              cursor: 'pointer',
              border: 'none',
              borderRadius: '0.5rem',
              padding: '0.625rem 1.25rem',
              fontSize: '0.875rem',
              fontWeight: 600,
              color: '#ffffff',
              background: 'linear-gradient(to right, #9333ea, #4f46e5)',
            }}
          >
            Reload page
          </button>
        </div>
      </body>
    </html>
  );
}
