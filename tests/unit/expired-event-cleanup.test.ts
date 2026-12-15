import { describe, it, expect } from 'vitest';
import { getStartOfDayUtc, isEventExpired } from '../../src/lib/cleanup/dates';

describe('Expired Event Cleanup Helpers', () => {
  it('computes start of UTC day accurately', () => {
    const d = new Date('2026-12-26T14:35:20.123Z');
    expect(getStartOfDayUtc(d).toISOString()).toBe('2026-12-26T00:00:00.000Z');
  });

  it('keeps an event active on the event date (Dec 25) and expires it the next day (Dec 26)', () => {
    const eventDate = new Date('2026-12-25T00:00:00.000Z');

    // Same day (Dec 25 morning and night) -> NOT expired
    expect(isEventExpired(eventDate, new Date('2026-12-25T00:00:00.000Z'))).toBe(false);
    expect(isEventExpired(eventDate, new Date('2026-12-25T23:59:59.999Z'))).toBe(false);

    // Next day (Dec 26 00:00:00 UTC) -> EXPIRED
    expect(isEventExpired(eventDate, new Date('2026-12-26T00:00:00.000Z'))).toBe(true);
    expect(isEventExpired(eventDate, new Date('2026-12-26T10:00:00.000Z'))).toBe(true);
  });

  it('returns false when eventDate is missing or invalid', () => {
    expect(isEventExpired(undefined)).toBe(false);
    expect(isEventExpired(null)).toBe(false);
    expect(isEventExpired('not-a-date')).toBe(false);
  });
});
