import React, { Suspense } from 'react';
import RegistrationTemplateListClient from '@/features/registration-templates/RegistrationTemplateListClient';
import { loadTemplates } from '@/features/registration-templates/server';

async function TemplateDataLoader() {
  const templates = await loadTemplates();

  return <RegistrationTemplateListClient initialTemplates={templates} />;
}

export default function RegistrationTemplatesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 bg-slate-200 dark:bg-slate-800 rounded-xl" />
            ))}
          </div>
        </div>
      }
    >
      <TemplateDataLoader />
    </Suspense>
  );
}

