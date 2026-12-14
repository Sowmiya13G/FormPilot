import { OAuth2Client } from 'google-auth-library';
import { oauth2 as googleOauth2 } from '@googleapis/oauth2';
import connectDB from '@/lib/db/mongoose';
import Integration from '@/models/Integration';
import { encrypt, decrypt } from '@/lib/crypto/encryption';
import { getEnv } from '@/config/env';
import { findGoogleIntegration } from '@/lib/google/integration';
import { safeGoogleErrorMessage } from '@/lib/google/errors';

export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

/**
 * Returns a configured Google OAuth2 Client instance
 */
export function createOAuth2Client() {
  const env = getEnv();
  const clientId = env.GOOGLE_CLIENT_ID || env.AUTH_GOOGLE_ID;
  const clientSecret = env.GOOGLE_CLIENT_SECRET || env.AUTH_GOOGLE_SECRET;
  const redirectUri =
    env.GOOGLE_REDIRECT_URI ||
    `${env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/integrations/google/callback`;

  if (!clientId || !clientSecret) {
    throw new Error(
      'Google OAuth credentials are not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.'
    );
  }

  return new OAuth2Client(clientId, clientSecret, redirectUri);
}

/**
 * Generate authorization URL for Google consent screen
 */
export function getGoogleAuthUrl(state?: string): string {
  const oauth2Client = createOAuth2Client();

  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent', // Always obtain a refresh token
    scope: GOOGLE_SCOPES,
    state: state || 'google_integration',
  });
}

/**
 * Exchange auth code for tokens and save into MongoDB Integration collection
 */
export async function handleGoogleOAuthCallback(code: string, orgId?: string) {
  const oauth2Client = createOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);

  // Fetch connected user profile email
  const oauth2 = googleOauth2({ version: 'v2', auth: oauth2Client });
  const userInfo = await oauth2.userinfo.get();
  const ownerEmail = userInfo.data.email || undefined;

  await connectDB();

  const existing = await findGoogleIntegration(orgId);
  const previousRefreshToken = existing?.encryptedTokens?.refreshToken;

  if (!tokens.refresh_token && !previousRefreshToken) {
    throw new Error(
      'Google did not return a refresh token. Remove FormPilot from your Google account permissions and reconnect to grant offline access.'
    );
  }

  const encryptedTokens = {
    accessToken: tokens.access_token ? encrypt(tokens.access_token) : undefined,
    refreshToken: tokens.refresh_token
      ? encrypt(tokens.refresh_token)
      : previousRefreshToken,
    idToken: tokens.id_token ? encrypt(tokens.id_token) : undefined,
    tokenType: tokens.token_type || 'Bearer',
    expiryDate: tokens.expiry_date || undefined,
  };

  const payload = {
    orgId,
    provider: 'GOOGLE_WORKSPACE' as const,
    ownerEmail,
    encryptedTokens,
    scopes: GOOGLE_SCOPES,
    status: 'CONNECTED' as const,
    lastTestedAt: new Date(),
    lastTestResult: {
      success: true,
      message: `Connected successfully as ${ownerEmail}`,
    },
  };

  if (existing) {
    Object.assign(existing, payload);
    await existing.save();
    return { integration: existing, ownerEmail };
  }

  const integration = await Integration.create(payload);
  return { integration, ownerEmail };
}

/**
 * Returns an authenticated OAuth2 client with auto-refresh configured
 */
export async function getAuthenticatedGoogleClient(
  _serviceName?: 'drive' | 'sheets' | 'gmail',
  orgId?: string
) {
  const oauth2Client = createOAuth2Client();

  // 1. Try loading credentials from database for this organization
  const integration = await findGoogleIntegration(orgId);

  let refreshToken: string | undefined;
  let accessToken: string | undefined;
  let expiryDate: number | undefined;

  if (integration?.encryptedTokens?.refreshToken) {
    refreshToken = decrypt(integration.encryptedTokens.refreshToken);
    if (integration.encryptedTokens.accessToken) {
      accessToken = decrypt(integration.encryptedTokens.accessToken);
    }
    expiryDate = integration.encryptedTokens.expiryDate;
  } else if (process.env.GOOGLE_REFRESH_TOKEN) {
    // 2. Fallback to environment variables
    refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
    accessToken = process.env.GOOGLE_ACCESS_TOKEN;
  }

  if (!refreshToken && !accessToken) {
    throw new Error(
      'Google Workspace is not connected. Please connect your Google account in FormPilot Settings.'
    );
  }

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: expiryDate,
  });

  // Attach auto-refresh listener to update database whenever a new access token is minted
  oauth2Client.on('tokens', async (newTokens) => {
    try {
      if (newTokens.access_token) {
        await connectDB();
        const updateFields: Record<string, unknown> = {
          'encryptedTokens.accessToken': encrypt(newTokens.access_token),
          'encryptedTokens.expiryDate': newTokens.expiry_date,
        };
        if (newTokens.refresh_token) {
          updateFields['encryptedTokens.refreshToken'] = encrypt(newTokens.refresh_token);
        }

        const filter = integration?._id
          ? { _id: integration._id }
          : { provider: 'GOOGLE_WORKSPACE' as const, ...(orgId ? { orgId } : {}) };

        await Integration.updateOne(filter, { $set: updateFields });
      }
    } catch (err) {
      console.error(
        'Failed to update refreshed Google tokens in database:',
        safeGoogleErrorMessage(err, 'Unknown token refresh persistence error')
      );
    }
  });

  return oauth2Client;
}

