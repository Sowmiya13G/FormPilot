const REDACTIONS: Array<[RegExp, string]> = [
  [/(access_token|refresh_token|id_token|client_secret|code)=([^&\s]+)/gi, '$1=[redacted]'],
  [/("?(?:access_token|refresh_token|id_token|client_secret)"?\s*:\s*)"[^"]*"/gi, '$1"[redacted]"'],
  [/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [redacted]'],
];

/**
 * Returns a client-safe, length-bounded Google API error message.
 * Strips OAuth tokens, auth codes and client secrets from any message before
 * it is logged or returned to the browser.
 */
export function safeGoogleErrorMessage(error: unknown, fallback: string): string {
  const raw = error instanceof Error && error.message ? error.message : fallback;
  const redacted = REDACTIONS.reduce(
    (message, [pattern, replacement]) => message.replace(pattern, replacement),
    raw
  );

  return redacted.replace(/\s+/g, ' ').trim().slice(0, 300) || fallback;
}
