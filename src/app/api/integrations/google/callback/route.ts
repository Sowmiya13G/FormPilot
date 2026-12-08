import { NextRequest, NextResponse } from 'next/server';
import { handleGoogleOAuthCallback } from '@/lib/google/auth';
import { safeGoogleErrorMessage } from '@/lib/google/errors';
import { requireOrgAdmin } from '@/lib/org/context';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');

  const redirectBase = `${request.nextUrl.origin}/settings`;

  let orgId: string;
  try {
    const ctx = await requireOrgAdmin();
    orgId = ctx.orgId;
  } catch {
    return NextResponse.redirect(`${request.nextUrl.origin}/login`);
  }

  if (error || !code) {
    return NextResponse.redirect(`${redirectBase}?error=${encodeURIComponent(error || 'missing_auth_code')}`);
  }

  try {
    const { ownerEmail } = await handleGoogleOAuthCallback(code, orgId);
    return NextResponse.redirect(`${redirectBase}?connected=true&email=${encodeURIComponent(ownerEmail || '')}`);
  } catch (err) {
    const message = safeGoogleErrorMessage(err, 'oauth_exchange_failed');
    console.error('Error handling Google OAuth callback:', message);
    return NextResponse.redirect(`${redirectBase}?error=${encodeURIComponent(message)}`);
  }
}

