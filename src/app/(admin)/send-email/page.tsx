import React, { Suspense } from 'react';
import EmailComposerClient from '@/features/send-email/EmailComposerClient';
import { loadEmailComposerData } from '@/features/send-email/server';

async function SendEmailDataLoader() {
  const { templates, campaigns, clientGroups, signatureHtml, senderEmail, siteUrl } =
    await loadEmailComposerData();

  return (
    <EmailComposerClient
      templates={templates}
      initialCampaigns={campaigns}
      initialClientGroups={clientGroups}
      initialSignatureHtml={signatureHtml}
      senderEmail={senderEmail}
      siteUrl={siteUrl}
    />
  );
}

export default function SendEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 h-96 bg-slate-200 dark:bg-slate-800 rounded-xl" />
            <div className="lg:col-span-5 h-96 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          </div>
        </div>
      }
    >
      <SendEmailDataLoader />
    </Suspense>
  );
}

