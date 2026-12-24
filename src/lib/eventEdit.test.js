import { describe, it, expect } from "vitest";
import { guestEventRows, rsvpFieldLocks, rsvpEditPatch, applyRsvpMirror } from "./eventEdit.js";

const tea = { id: "tea", name: "Tea", is_active: true };
const banquet = { id: "banquet", name: "Banquet", is_active: true, requires_meal: true };
const hidden = { id: "hidden", name: "Old", is_active: false };
const events = [tea, banquet, hidden];
const row = (guest_id, event_id, extra = {}) => ({ guest_id, event_id, invited: true, status: "pending", ...extra });
const guest = { id: "g1", primary_guest_id: null };

describe("guestEventRows", () => {
  it("lists the guest's invited events with their current answers", () => {
    const rows = [row("g1", "banquet", { status: "confirmed", meal_choice: "Halal", dietary_notes: "No nuts" })];
    expect(guestEventRows(guest, events, rows)).toEqual([
      { ev: banquet, status: "confirmed", meal: "Halal", dietary: "No nuts" },
    ]);
  });

  it("gives a plus-one the events their primary is invited to", () => {
    const child = { id: "c1", primary_guest_id: "g1" };
    expect(guestEventRows(child, events, [row("g1", "tea")])).toEqual([
      { ev: tea, status: "pending", meal: "", dietary: "" },
    ]);
  });

  it("includes a hidden event the guest still has an answer row for, since it counts towards the status", () => {
    const out = guestEventRows(guest, events, [row("g1", "tea"), row("g1", "hidden")]);
    expect(out.map((r) => r.ev.id)).toEqual(["tea", "hidden"]);
  });

  it("skips un-invited events and copes with missing data", () => {
    expect(guestEventRows(guest, events, [row("g1", "tea", { invited: false })])).toEqual([]);
    expect(guestEventRows(guest, undefined, undefined)).toEqual([]);
  });
});

describe("rsvpFieldLocks", () => {
  const rowsFor = (...ids) => ids.map((id) => ({ ev: { id } }));

  it("leaves everything editable without event invitations", () => {
    expect(rsvpFieldLocks([], "banquet")).toEqual({ status: false, meal: false });
  });
  it("locks the meal only when the guest is invited to the meal event", () => {
    expect(rsvpFieldLocks(rowsFor("tea", "banquet"), "banquet")).toEqual({ status: true, meal: true });
    expect(rsvpFieldLocks(rowsFor("tea"), "banquet")).toEqual({ status: true, meal: false });
    expect(rsvpFieldLocks(rowsFor("tea"), null)).toEqual({ status: true, meal: false });
  });
});

describe("rsvpEditPatch", () => {
  const form = {
    rsvp_status: "pending", meal_choice: "", dietary_notes: "", relationship_group: "family",
    friend_subgroup: "army", party: "bride", email: " a@example.com ", wants_to_speak: "",
  };
  const now = "2026-12-24T00:00:00.000Z";

  it("never writes back a stale status, meal or dietary note that the events own", () => {
    const patch = rsvpEditPatch(form, { rsvp_status: "confirmed" }, { status: true, meal: true }, now);
    expect(patch).toEqual({
      relationship_group: "family", friend_subgroup: "", party: "bride", email: "a@example.com", wants_to_speak: "",
    });
  });

  it("saves every field and stamps a changed status when nothing is locked", () => {
    const patch = rsvpEditPatch({ ...form, rsvp_status: "declined" }, { rsvp_status: "pending" }, { status: false, meal: false }, now);
    expect(patch).toMatchObject({ rsvp_status: "declined", rsvp_at: now, meal_choice: "", dietary_notes: "" });
  });

  it("does not stamp an unchanged status", () => {
    expect(rsvpEditPatch(form, {}, { status: false, meal: false }, now)).not.toHaveProperty("rsvp_at");
  });
});

describe("applyRsvpMirror", () => {
  const g = { ...guest, name: "Ann", rsvp_status: "pending", meal_choice: "Old", dietary_notes: "Old note" };
  const rows = [row("g1", "banquet", { status: "confirmed", meal_choice: "Halal", dietary_notes: "No nuts", responded_at: "2026-01-01" })];

  it("derives the overall answer from the guest's event answers", () => {
    expect(applyRsvpMirror(g, rows, "banquet")).toMatchObject({
      name: "Ann", rsvp_status: "confirmed", meal_choice: "Halal", dietary_notes: "No nuts", rsvp_at: "2026-01-01",
    });
  });
  it("keeps the meal and dietary notes when no meal event is chosen", () => {
    expect(applyRsvpMirror(g, rows, null)).toMatchObject({ rsvp_status: "confirmed", meal_choice: "Old", dietary_notes: "Old note" });
  });
  it("leaves a guest with no event rows of their own alone", () => {
    expect(applyRsvpMirror({ ...g, id: "g2" }, rows, "banquet")).toEqual({ ...g, id: "g2" });
  });
});
