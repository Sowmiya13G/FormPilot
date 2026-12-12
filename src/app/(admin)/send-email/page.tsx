import React, { Suspense } from 'react';
import EmailComposerClient from '@/features/send-email/EmailComposerClient';
import { loadEmailComposerData } from '@/features/send-email/server';

interface SendEmailPageProps {
  searchParams: Promise<{ groupId?: string }>;
}

async function SendEmailDataLoader({ groupId }: { groupId?: string }) {
  const {
    templates,
    campaigns,
    clientGroups,
    signatureHtml,
    senderEmail,
    gmailConnected,
    connectedEmail,
    siteUrl,
  } = await loadEmailComposerData();

  return (
    <EmailComposerClient
      templates={templates}
      initialCampaigns={campaigns}
      initialClientGroups={clientGroups}
      initialSelectedGroupId={groupId}
      initialSignatureHtml={signatureHtml}
      senderEmail={senderEmail}
      gmailConnected={gmailConnected}
      connectedEmail={connectedEmail}
      siteUrl={siteUrl}
    />
  );
}

export default async function SendEmailPage({ searchParams }: SendEmailPageProps) {
  const { groupId } = await searchParams;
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
      <SendEmailDataLoader groupId={groupId} />
    </Suspense>
  );
}

