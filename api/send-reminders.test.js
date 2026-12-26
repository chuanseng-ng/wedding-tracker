import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const state = vi.hoisted(() => ({ sent: [], tables: {}, failing: null }));

vi.mock("./_lib/supabaseAdmin.js", () => ({
  supabaseAdmin: () => ({
    from: (table) => {
      const filters = {};
      const q = {};
      for (const m of ["select", "neq", "limit", "update", "in"]) q[m] = () => q;
      q.eq = (k, v) => { filters[k] = v; return q; };
      const result = () => {
        if (state.failing === table) return { data: null, error: { message: "down" } };
        const rows = state.tables[table];
        const own = table === "guest_event_rsvps" ? rows.filter((r) => r.guest_id === filters.guest_id) : rows;
        return { data: own, error: null };
      };
      q.maybeSingle = async () => result();
      q.then = (ok, fail) => Promise.resolve(result()).then(ok, fail);
      return q;
    },
  }),
}));
vi.mock("./_lib/emailProvider.js", () => ({
  sendEmail: async (m) => { state.sent.push(m); },
  getFromAddress: () => "couple@example.com",
  missingEmailEnvVars: () => [],
}));

import handler from "./send-reminders.js";

const guest = (id, relationship_group) => ({
  id, name: id, email: `${id}@example.com`, rsvp_status: "confirmed", relationship_group, last_reminder_sent_at: "2027-09-13",
});

// Runs the 30-day job; returns each guest's schedule labels.
async function remind() {
  const res = { status: () => res, json: () => res, end: () => res };
  await handler({ headers: { authorization: "Bearer s" }, query: { override_days: "30" } }, res);
  return Object.fromEntries(state.sent.map((m) => [
    m.to.split("@")[0], ["Tea Ceremony", "Solemnisation", "Meal"].filter((l) => m.html.includes(`>${l}</td>`)),
  ]));
}

describe("30-day reminder email", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "s");
    state.sent = [];
    state.failing = null;
    state.tables = {
      weddings: {
        bride_name: "Mei", groom_name: "Wei", wedding_date: "2027-12-12", venue_name: "Hall", enable_smart_rsvp: true,
        tea_ceremony_time: "09:00:00", ceremony_time: "11:00:00", dinner_time: "12:00:00",
      },
      guests: [guest("family", "family"), guest("colleague", "colleagues"), guest("skipsRom", "family")],
      wedding_events: [
        { id: "tea", start_time: "09:00:00", is_active: true, audience_groups: ["family"] },
        { id: "rom", start_time: "11:00:00", is_active: true, audience_groups: ["family"] },
        { id: "lunch", start_time: "12:00:00", is_active: true, audience_groups: [] },
      ],
      guest_event_rsvps: [["tea", "confirmed"], ["rom", "declined"], ["lunch", "confirmed"]]
        .map(([event_id, status]) => ({ guest_id: "skipsRom", event_id, status, invited: true })),
    };
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("lists only the events each guest is going to", async () => {
    expect(await remind()).toEqual({
      family: ["Tea Ceremony", "Solemnisation", "Meal"],
      colleague: ["Meal"],
      skipsRom: ["Tea Ceremony", "Meal"],
    });
  });

  it("calls the meal a meal, since it may not be a dinner", async () => {
    await remind();
    expect(state.sent[0].subject).toContain("One month to go");
    expect(state.sent[0].html).not.toContain("Dinner");
  });

  it("lists every time that is set when per-event RSVP is off", async () => {
    Object.assign(state.tables.weddings, { enable_smart_rsvp: false, ceremony_time: null });
    expect((await remind()).colleague).toEqual(["Tea Ceremony", "Meal"]);
  });

  it("still sends the full schedule if the events can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.failing = "wedding_events";
    expect((await remind()).colleague).toEqual(["Tea Ceremony", "Solemnisation", "Meal"]);
  });
});
