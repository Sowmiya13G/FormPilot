/**
 * Returns 00:00:00.000 UTC for the given date.
 */
export function getStartOfDayUtc(date: Date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
}

/**
 * An event is expired starting the calendar day AFTER its eventDate.
 * Example: eventDate = 2026-12-25 -> active all of Dec 25, expired on Dec 26 00:00 UTC.
 */
export function isEventExpired(
  eventDate: Date | string | undefined | null,
  now: Date = new Date()
): boolean {
  if (!eventDate) return false;
  const parsed = eventDate instanceof Date ? eventDate : new Date(eventDate);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() < getStartOfDayUtc(now).getTime();
}
