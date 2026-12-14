import React, { Suspense } from 'react';
import connectDB from '@/lib/db/mongoose';
import Registration from '@/models/Registration';
import { requireOrgContext, withOrgScope } from '@/lib/org/context';
import ScanQrClient from '@/features/scan-qr/ScanQrClient';
import { IRegistration } from '@/types';

async function ScanQrLoader() {
  const { orgId, isDefaultOrg } = await requireOrgContext();
  await connectDB();

  const rawCheckIns = await Registration.find(
    withOrgScope({ attendanceStatus: 'CHECKED_IN' }, orgId, isDefaultOrg)
  )
    .sort({ checkedInAt: -1 })
    .limit(30)
    .lean();

  const checkIns: IRegistration[] = JSON.parse(JSON.stringify(rawCheckIns));

  return <ScanQrClient initialCheckIns={checkIns} />;
}

export default function ScanQrPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
          <div className="h-72 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        </div>
      }
    >
      <ScanQrLoader />
    </Suspense>
  );
}
