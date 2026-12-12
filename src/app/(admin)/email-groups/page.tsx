import React, { Suspense } from 'react';
import EmailGroupsClient from '@/features/email-groups/EmailGroupsClient';
import { loadEmailGroupsData } from '@/features/email-groups/server';

async function EmailGroupsLoader() {
  const { groups, defaultSenderEmail } = await loadEmailGroupsData();

  return (
    <EmailGroupsClient
      initialGroups={groups}
      defaultSenderEmail={defaultSenderEmail}
    />
  );
}

export default function EmailGroupsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
          <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        </div>
      }
    >
      <EmailGroupsLoader />
    </Suspense>
  );
}
