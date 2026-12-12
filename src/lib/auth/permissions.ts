import mongoose from 'mongoose';
import { auth } from '@/lib/auth';
import connectToDatabase from '@/lib/db/mongoose';
import User from '@/models/User';
import { Role, SessionUser } from '@/types';
import { toApiError } from '@/lib/api/response';

/**
 * Explicit, non-production development admin.
 *
 * Disabled by default. Even when enabled it is only honoured outside
 * production, so a missing/invalid session can never grant admin access in a
 * real deployment.
 */
const DEV_ADMIN: SessionUser = {
  id: 'dev-admin-user',
  email: 'admin@wonderla.com',
  name: 'Wonderla Administrator',
  role: 'ADMIN',
};

function isDevAdminEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_ADMIN === 'true';
}

/**
 * Returns the authenticated user for the current request, or `null`.
 * Never falls back to an administrator implicitly.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return isDevAdminEnabled() ? DEV_ADMIN : null;
    }

    const sessionUser = session.user as SessionUser;

    try {
      if (!mongoose.Types.ObjectId.isValid(sessionUser.id)) {
        return isDevAdminEnabled() ? DEV_ADMIN : null;
      }
      await connectToDatabase();
      const dbUser = await User.findById(sessionUser.id).lean();
      if (!dbUser) {
        return isDevAdminEnabled() ? DEV_ADMIN : null;
      }
      if (!dbUser.active) {
        return null;
      }
      return {
        ...sessionUser,
        email: dbUser.email,
        name: dbUser.name,
        image: dbUser.image,
        role: dbUser.role,
      };
    } catch {
      // Transient DB failure: trust the signed session rather than locking everyone out.
      return sessionUser;
    }
  } catch {
    // Missing AUTH_SECRET, invalid token, or build-time static generation.
    return isDevAdminEnabled() ? DEV_ADMIN : null;
  }
}

/** Throws `UNAUTHORIZED` when there is no authenticated user. */
export async function requireAuth(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('UNAUTHORIZED');
  }
  return user;
}

/** Throws `UNAUTHORIZED` or `FORBIDDEN` when the role is not permitted. */
export async function requireRole(allowedRoles: Role[]): Promise<SessionUser> {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.role)) {
    throw new Error('FORBIDDEN');
  }
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  return requireRole(['ADMIN']);
}

export async function requireEditor(): Promise<SessionUser> {
  return requireRole(['ADMIN', 'EDITOR']);
}

export function handleAuthError(error: unknown) {
  return toApiError(error);
}
