import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongoose';
import User from '@/models/User';
import { hashPassword } from '@/lib/auth/password';
import { signupSchema } from '@/lib/validations/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { logAudit } from '@/lib/audit';
import type { Role } from '@/types';

function parseRole(value: string | undefined): Role | null {
  const normalized = value?.trim().toUpperCase();
  if (normalized === 'ADMIN' || normalized === 'EDITOR' || normalized === 'VIEWER') {
    return normalized;
  }
  return null;
}

function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) return forwardedFor.split(',')[0].trim();
  return request.headers.get('x-real-ip') || '127.0.0.1';
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rateLimit = checkRateLimit(`signup:${clientIp}`, { limit: 5, windowMs: 60 * 1000 });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many signup attempts. Please try again in a minute.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = signupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Invalid signup details',
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const { name, email, password } = parsed.data;

    await connectDB();

    const existing = await User.findOne({ email });
    if (existing) {
      return NextResponse.json(
        { success: false, error: 'An account with this email already exists. Please sign in instead.' },
        { status: 409 }
      );
    }

    const initialAdmins = (process.env.INITIAL_ADMIN_EMAILS || '')
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);

    const totalUsers = await User.countDocuments({});
    const explicitRole = parseRole(process.env.SIGNUP_DEFAULT_ROLE);
    const role: Role =
      explicitRole ??
      (totalUsers === 0 || initialAdmins.includes(email) ? 'ADMIN' : 'VIEWER');

    const passwordHash = await hashPassword(password);

    const user = await User.create({
      email,
      name,
      role,
      active: true,
      authProvider: 'credentials',
      passwordHash,
      lastLoginAt: new Date(),
      createdBy: 'self-signup',
    });

    await logAudit({
      actor: email,
      action: 'USER_SIGNED_UP',
      resourceType: 'User',
      resourceId: user._id.toString(),
      afterSummary: { email, name, role },
      ipAddress: clientIp,
      userAgent: request.headers.get('user-agent') || undefined,
    });

    return NextResponse.json(
      {
        success: true,
        data: { id: user._id.toString(), email: user.email, name: user.name, role: user.role },
        message: 'Account created successfully',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error in POST /api/auth/signup:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create account. Please try again.' },
      { status: 500 }
    );
  }
}
