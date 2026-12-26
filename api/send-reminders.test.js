import { describe, it, expect, vi, afterEach } from "vitest";

const sent = vi.hoisted(() => []);

vi.mock("./_lib/supabaseAdmin.js", () => ({
  supabaseAdmin: () => ({
    from: (table) => {
      const data = {
        weddings: {
          bride_name: "Mei", groom_name: "Wei", wedding_date: "2027-12-12", venue_name: "Hall",
          ceremony_time: "11:00:00", dinner_time: "12:00:00",
        },
        guests: [{ id: "g1", name: "Ann", email: "ann@example.com", last_reminder_sent_at: "2027-09-13" }],
      }[table];
      const q = {};
      for (const m of ["select", "eq", "neq", "limit", "update", "in"]) q[m] = () => q;
      q.maybeSingle = async () => ({ data, error: null });
      q.then = (ok, fail) => Promise.resolve({ data, error: null }).then(ok, fail);
      return q;
    },
  }),
}));
vi.mock("./_lib/emailProvider.js", () => ({
  sendEmail: async (m) => { sent.push(m); },
  getFromAddress: () => "couple@example.com",
  missingEmailEnvVars: () => [],
}));

import handler from "./send-reminders.js";

describe("30-day reminder email", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("calls the meal a meal, since it may not be a dinner", async () => {
    vi.stubEnv("CRON_SECRET", "s");
    const res = { status: () => res, json: () => res, end: () => res };
    await handler({ headers: { authorization: "Bearer s" }, query: { override_days: "30" } }, res);
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toContain("One month to go");
    expect(sent[0].html).toContain(">Meal</td>");
    expect(sent[0].html).not.toContain("Dinner");
  });
});
