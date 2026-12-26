import { eventAnswers } from "../../src/lib/eventEdit.js";
import { weddingForGuest } from "../../src/lib/weddingIcs.js";

// With per-event RSVP, leaves out the times of events the guest isn't going to. If
// the events can't be read, the full day is better than no email.
export async function weddingAsAttended(supabase, wedding, guest) {
  if (!wedding.enable_smart_rsvp) return wedding;
  const [events, rsvps] = await Promise.all([
    supabase.from("wedding_events").select("id, event_date, start_time, is_active, audience_groups").eq("is_active", true),
    supabase.from("guest_event_rsvps").select("guest_id, event_id, invited, status").eq("guest_id", guest.id),
  ]);
  const error = events.error || rsvps.error;
  if (error) {
    console.error("[attended-wedding] event lookup failed:", error.message || error);
    return wedding;
  }
  const going = new Set((eventAnswers([guest], events.data, rsvps.data, null).get(guest.id) || [])
    .filter((r) => r.status === "confirmed").map((r) => r.ev.id));
  return weddingForGuest(wedding, events.data, (id) => going.has(id));
}
