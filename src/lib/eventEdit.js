// Pure helpers for the admin RSVP edit panel. Once a guest has event answers,
// the database works out their overall status (and, for guests invited to the
// chosen meal event, meal and dietary notes) from those answers. The panel must
// not write its own copy of those fields back over the result.
import { deriveLegacyRsvp } from "./rsvpMirror.js";

const list = (v) => (Array.isArray(v) ? v : []);

/**
 * The events to show for a guest, with their current answers. Plus-ones inherit
 * their primary's active events. A hidden event is listed while the guest still
 * has an invited row for it, because that row counts towards their status.
 */
export function guestEventRows(guest, events, eventRsvps) {
  const rows = list(eventRsvps);
  const ownerId = guest.primary_guest_id || guest.id;
  const find = (guestId, eventId) => rows.find((r) => r.guest_id === guestId && r.event_id === eventId);
  return list(events)
    .map((ev) => ({ ev, own: find(guest.id, ev.id) }))
    .filter(({ ev, own }) => own?.invited || (ev.is_active !== false && find(ownerId, ev.id)?.invited))
    .map(({ ev, own }) => ({
      ev,
      status: own?.status || "pending",
      meal: own?.meal_choice || "",
      dietary: own?.dietary_notes || "",
    }));
}

/** Which overall fields are worked out from the event answers. */
export function rsvpFieldLocks(eventRows, primaryMealEventId) {
  return {
    status: eventRows.length > 0,
    meal: !!primaryMealEventId && eventRows.some((r) => r.ev.id === primaryMealEventId),
  };
}

/** The `guests` patch for the panel's Save button, leaving out locked fields. */
export function rsvpEditPatch(form, guest, locks, now = new Date().toISOString()) {
  const patch = {
    relationship_group: form.relationship_group,
    friend_subgroup: form.relationship_group === "friends" ? form.friend_subgroup : "",
    party: form.party,
    email: form.email.trim(),
    wants_to_speak: form.wants_to_speak,
  };
  if (!locks.status) {
    patch.rsvp_status = form.rsvp_status;
    if (form.rsvp_status !== (guest.rsvp_status || "pending")) patch.rsvp_at = now;
  }
  if (!locks.meal) {
    patch.meal_choice = form.meal_choice;
    patch.dietary_notes = form.dietary_notes;
  }
  return patch;
}

/** The guest as the database trigger will leave them, for an instant update. */
export function applyRsvpMirror(guest, eventRsvps, primaryMealEventId) {
  const derived = deriveLegacyRsvp(list(eventRsvps).filter((r) => r.guest_id === guest.id), primaryMealEventId);
  if (!derived) return guest;
  const { rsvp_status, rsvp_at, meal_choice, dietary_notes } = derived;
  return { ...guest, rsvp_status, rsvp_at, ...(primaryMealEventId ? { meal_choice, dietary_notes } : {}) };
}
