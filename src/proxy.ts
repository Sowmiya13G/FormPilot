import { NextResponse, type NextRequest } from 'next/server';

/**
 * Next.js 16 proxy (formerly middleware).
 * Provides a coarse authentication gate before routes render.
 *
 * Authorization (roles, tenant scoping) is always re-verified server-side in
 * route handlers via `requireAuth` / `requireRole` — never trusted from here.
 */

const SESSION_COOKIE_PREFIXES = ['authjs.session-token', '__Secure-authjs.session-token'];

const PROTECTED_PAGE_PREFIXES = [
  '/dashboard',
  '/registration-templates',
  '/components',
  '/registrations',
  '/send-email',
  '/users',
  '/settings',
];

const PROTECTED_API_PREFIXES = [
  '/api/components',
  '/api/templates',
  '/api/users',
  '/api/registrations',
  '/api/settings',
  '/api/audit-logs',
  '/api/email',
  '/api/integrations',
];

function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((cookie) => SESSION_COOKIE_PREFIXES.some((prefix) => cookie.name.startsWith(prefix)));
}

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function proxy(request: NextRequest) {
  const { nextUrl } = request;
  const { pathname, origin } = nextUrl;
  const hasSession = hasSessionCookie(request);

  // Root entry point: send authenticated users to the dashboard, others to login.
  if (pathname === '/') {
    return NextResponse.redirect(new URL(hasSession ? '/dashboard' : '/login', origin));
  }

  if (matchesPrefix(pathname, PROTECTED_API_PREFIXES)) {
    if (!hasSession) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Authentication required' },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  if (matchesPrefix(pathname, PROTECTED_PAGE_PREFIXES)) {
    if (!hasSession) {
      const loginUrl = new URL('/login', origin);
      loginUrl.searchParams.set('callbackUrl', `${pathname}${nextUrl.search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
