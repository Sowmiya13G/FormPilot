import { NextRequest, NextResponse } from 'next/server';
import { cleanupExpiredEvents } from '@/lib/cleanup/expired-events';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgAdmin } from '@/lib/org/context';

async function handleCleanup(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    const result = await cleanupExpiredEvents();
    return NextResponse.json({ success: true, ...result });
  }

  try {
    const { orgId, isDefaultOrg } = await requireOrgAdmin();
    const result = await cleanupExpiredEvents({ orgId, isDefaultOrg });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return handleAuthError(error);
  }
}

export async function GET(request: NextRequest) {
  return handleCleanup(request);
}

export async function POST(request: NextRequest) {
  return handleCleanup(request);
}
