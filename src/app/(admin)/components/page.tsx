import React, { Suspense } from 'react';
import ComponentCatalogClient from '@/features/components/ComponentCatalogClient';
import { loadComponents } from '@/features/components/server';

async function ComponentDataLoader() {
  const components = await loadComponents();

  return <ComponentCatalogClient initialComponents={components} />;
}

export default function ComponentsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-40 bg-slate-200 dark:bg-slate-800 rounded-xl" />
            ))}
          </div>
        </div>
      }
    >
      <ComponentDataLoader />
    </Suspense>
  );
}

