import React, { Suspense } from 'react';
import RegistrationsClient from '@/features/registrations/RegistrationsClient';
import { loadRegistrations } from '@/features/registrations/server';

async function RegistrationsDataLoader() {
  const { registrations, total, distinctEvents } = await loadRegistrations();

  return (
    <RegistrationsClient
      initialRegistrations={registrations}
      initialTotal={total}
      distinctEvents={distinctEvents}
    />
  );
}

export default function RegistrationsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
          <div className="h-14 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          <div className="h-96 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        </div>
      }
    >
      <RegistrationsDataLoader />
    </Suspense>
  );
}

