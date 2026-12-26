import { buildWeddingIcs, weddingForGuest } from "../lib/weddingIcs.js";

// The wedding's .ics as a download link, or null without a wedding date. With
// per-event RSVP, `events` and the guest's `answers` ({ eventId: status }) leave
// out the times of events they aren't going to.
export function buildIcsDataUrl(wedding, fallbackSummary, events = [], answers = {}) {
  const ics = buildWeddingIcs(weddingForGuest(wedding, events, (id) => answers[id] === "confirmed"), fallbackSummary);
  return ics && "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);
}
