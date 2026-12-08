import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

/**
 * Shared API response helpers.
 *
 * Keeps the existing `{ success, error, ... }` envelope used throughout the
 * app while giving new handlers a single, typed way to build responses.
 */

export type ApiFailure = {
  success: false;
  error: string;
  code?: string;
};

export type ApiSuccess<T extends Record<string, unknown> = Record<string, unknown>> = {
  success: true;
} & T;

export type ApiResponse<T extends Record<string, unknown> = Record<string, unknown>> =
  | ApiSuccess<T>
  | ApiFailure;

export function apiSuccess<T extends Record<string, unknown>>(
  payload: T = {} as T,
  init?: ResponseInit
) {
  return NextResponse.json<ApiSuccess<T>>({ success: true, ...payload }, init);
}

export function apiError(message: string, status = 500, code?: string) {
  return NextResponse.json<ApiFailure>({ success: false, error: message, code }, { status });
}

export function apiZodError(error: ZodError, status = 400) {
  const message = error.issues
    .map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`)
    .join('; ');
  return apiError(message || 'Invalid request payload', status, 'VALIDATION_ERROR');
}

/**
 * Maps a caught value to a safe API error response. Internal details are only
 * surfaced for explicitly known error codes.
 */
export function toApiError(error: unknown, fallback = 'Internal server error') {
  if (error instanceof ZodError) {
    return apiZodError(error);
  }

  if (error instanceof Error) {
    switch (error.message) {
      case 'UNAUTHORIZED':
        return apiError('Unauthorized: Authentication required', 401, 'UNAUTHORIZED');
      case 'FORBIDDEN':
        return apiError('Forbidden: Insufficient permissions', 403, 'FORBIDDEN');
      case 'NOT_FOUND':
        return apiError('Resource not found', 404, 'NOT_FOUND');
      default:
        console.error('[api] Unhandled error:', error);
    }
  } else {
    console.error('[api] Unhandled non-error value:', error);
  }

  return apiError(fallback, 500, 'INTERNAL_ERROR');
}
