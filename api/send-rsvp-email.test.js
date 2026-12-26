import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const state = vi.hoisted(() => ({ wedding: null, sent: [] }));

vi.mock("./_lib/supabaseAdmin.js", () => ({
  supabaseAdmin: () => ({
    from: (table) => {
      const guest = { name: "ann lee", email: "ann@example.com", rsvp_status: "confirmed", rsvp_token: "t" };
      const q = { select: () => q, eq: () => q, limit: () => q };
      q.single = async () => ({ data: guest, error: null });
      q.maybeSingle = async () => ({ data: table === "weddings" ? state.wedding : null, error: null });
      return q;
    },
  }),
}));
vi.mock("./_lib/emailProvider.js", () => ({
  sendEmail: async (m) => { state.sent.push(m); },
  getFromAddress: () => "couple@example.com",
  missingEmailEnvVars: () => [],
}));

import handler from "./send-rsvp-email.js";
import { buildIcsDataUrl } from "../src/rsvp/buildIcs.js";

const WEDDING = {
  id: "w1", bride_name: "Mei", groom_name: "Wei", wedding_date: "2027-12-12",
  ceremony_time: "11:00:00", dinner_time: "12:00:00", wedding_timezone: "Asia/Singapore",
  venue_name: "Grand Hall", venue_address: "1 Road\nSingapore",
};

async function confirm(wedding) {
  state.wedding = wedding;
  const res = { status(c) { res.code = c; return res; }, json() { return res; }, end() { return res; } };
  await handler({ method: "POST", headers: { "x-webhook-secret": "s" }, body: { guest_id: "g1" } }, res);
  const [mail] = state.sent;
  return { code: res.code, html: mail?.html, ics: mail && Buffer.from(mail.attachments[0].content, "base64").toString() };
}

describe("confirmation email", () => {
  beforeEach(() => { state.sent = []; vi.stubEnv("RSVP_WEBHOOK_SECRET", "s"); });
  afterEach(() => vi.unstubAllEnvs());

  it("attaches the same event as the Add to Calendar button", async () => {
    const { code, html, ics } = await confirm(WEDDING);
    const stamp = (s) => s.replace(/DTSTAMP:.*/, "");
    expect(code).toBe(200);
    expect(html).toContain("Ceremony: 11:00&nbsp;&nbsp;·&nbsp;&nbsp;Dinner: 12:00");
    expect(stamp(ics)).toBe(stamp(decodeURIComponent(buildIcsDataUrl(WEDDING).split(",")[1])));
  });

  it("still sends when the meal time or both times aren't set", async () => {
    const one = await confirm({ ...WEDDING, dinner_time: null });
    expect(one.html).toContain("Ceremony: 11:00");
    expect(one.html).not.toContain("Dinner:");
    state.sent = [];
    const none = await confirm({ ...WEDDING, dinner_time: null, ceremony_time: null });
    expect(none.html).not.toContain("Ceremony:");
    expect(none.ics).toContain("DTSTART;VALUE=DATE:20271212");
  });
});
