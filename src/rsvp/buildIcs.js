import { buildWeddingIcs } from "../lib/weddingIcs.js";

// The wedding's .ics as a download link, or null without a wedding date.
export function buildIcsDataUrl(wedding, fallbackSummary) {
  const ics = buildWeddingIcs(wedding, fallbackSummary);
  return ics && "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);
}
