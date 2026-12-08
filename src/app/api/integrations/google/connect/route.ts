import { NextResponse } from 'next/server';
import { getGoogleAuthUrl } from '@/lib/google/auth';
import { safeGoogleErrorMessage } from '@/lib/google/errors';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgAdmin } from '@/lib/org/context';

export async function GET() {
  try {
    await requireOrgAdmin();
  } catch (error) {
    return handleAuthError(error);
  }

  try {
    const authUrl = getGoogleAuthUrl('settings_connect');
    return NextResponse.redirect(authUrl);
  } catch (err) {
    console.error(
      'Error generating Google auth URL:',
      safeGoogleErrorMessage(err, 'Failed to initialize Google OAuth')
    );
    return NextResponse.json(
      {
        error:
          'Failed to initialize Google OAuth. Ensure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are configured.',
      },
      { status: 500 }
    );
  }
}

