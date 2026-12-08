import React, { Suspense } from 'react';
import SettingsClient from '@/features/settings/SettingsClient';
import { loadSettingsData } from '@/features/settings/server';

async function SettingsDataLoader() {
  const { settings, integration, auditLogs } = await loadSettingsData();

  return (
    <SettingsClient
      initialSettings={settings}
      initialIntegration={integration}
      initialAuditLogs={auditLogs}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
          <div className="h-28 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-xl" />
            <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-xl" />
            <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          </div>
        </div>
      }
    >
      <SettingsDataLoader />
    </Suspense>
  );
}

