import { EVENT_AUDIENCES } from "./eventVisibility.js";

// Also the cap in submit_rsvp / submit_rsvp_events.
export const MAX_PLUS_ONES = 6;

/**
 * How many additional guests each relationship group may bring, from
 * `weddings.plus_one_limits`. A group without a usable saved limit gets the
 * default: none for colleagues, the maximum for everyone else.
 *
 * Like event audiences this only shapes the form: guests pick their own group.
 */
export function plusOneLimits(saved) {
  return Object.fromEntries(EVENT_AUDIENCES.map((group) => {
    const n = saved?.[group];
    const usable = Number.isInteger(n) && n >= 0 && n <= MAX_PLUS_ONES;
    return [group, usable ? n : group === "colleagues" ? 0 : MAX_PLUS_ONES];
  }));
}

/** One guest's limit. No answer, and "It's complicated", count as Other. */
export function plusOneLimitFor(saved, relationshipGroup) {
  const limits = plusOneLimits(saved);
  return limits[relationshipGroup] ?? limits.other;
}
