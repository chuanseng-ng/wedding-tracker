import { useState } from "react";
import { filterInvitations, needsSentUpdate, formatSentDate } from "../lib/invitationLog.js";

const FILTERS = [
  ["all", "All guests"],
  ["unsent", "Not sent yet"],
  ["sent", "Sent"],
  ["bride", "Bride side"],
  ["groom", "Groom side"],
  ["family", "Family"],
  ["friends", "Friends"],
  ["colleagues", "Colleagues"],
  ["other", "Other"],
];

const styles = `
  .il-panel { background: white; border-radius: var(--radius); box-shadow: var(--shadow); overflow: hidden; }
  .il-hd { display: flex; align-items: center; gap: 12px; width: 100%; padding: 16px 18px; border: none; background: none; cursor: pointer; font-family: 'DM Sans', sans-serif; text-align: left; }
  .il-hd-title { font-size: 14px; font-weight: 600; color: var(--charcoal); }
  .il-hd-sub { font-size: 12px; color: var(--brown); opacity: 0.7; }
  .il-chevron { margin-left: auto; color: var(--brown); opacity: 0.5; transition: transform 0.15s; }
  .il-chevron.open { transform: rotate(90deg); }
  .il-body { border-top: 1px solid rgba(201,168,76,0.15); padding: 16px 18px; display: flex; flex-direction: column; gap: 12px; }
  .il-note { font-size: 12px; color: var(--brown); opacity: 0.75; line-height: 1.5; }
  .il-bulk { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .il-select { padding: 7px 10px; border: 1px solid rgba(201,168,76,0.3); border-radius: 6px; font-family: 'DM Sans', sans-serif; font-size: 13px; color: var(--charcoal); background: white; cursor: pointer; }
  .il-btn { padding: 6px 12px; border-radius: 6px; font-size: 12px; font-weight: 500; cursor: pointer; border: 1px solid rgba(92,74,42,0.2); background: white; color: var(--brown); font-family: 'DM Sans', sans-serif; }
  .il-btn.main { border-color: var(--gold); background: var(--warm-white); color: var(--gold-dark); }
  .il-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .il-list { max-height: 360px; overflow-y: auto; }
  .il-row { display: flex; align-items: center; gap: 10px; padding: 9px 2px; border-bottom: 1px solid rgba(201,168,76,0.12); font-size: 13px; color: var(--charcoal); cursor: pointer; }
  .il-row input { width: 16px; height: 16px; accent-color: var(--gold); cursor: pointer; }
  .il-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .il-date { font-size: 12px; color: var(--brown); opacity: 0.75; white-space: nowrap; }
`;

export default function InvitationLog({ guests, available, onMarkSent }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("all");

  const shown = filterInvitations(guests, filter).sort((a, b) => a.name.localeCompare(b.name));
  const sentCount = filterInvitations(guests, "sent").length;
  const toSend = needsSentUpdate(shown, true).length;
  const toClear = needsSentUpdate(shown, false).length;

  return (
    <>
      <style>{styles}</style>
      <div className="il-panel">
        <button type="button" className="il-hd" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className="il-hd-title">Invitations sent</span>
          <span className="il-hd-sub">{sentCount} of {guests.length} guests</span>
          <span className={`il-chevron${open ? " open" : ""}`}>▶</span>
        </button>

        {open && (
          <div className="il-body">
            <div className="il-note">
              {available
                ? "A record for you only. It doesn’t send anything or change anyone’s RSVP. Additional guests are covered by the main guest’s invitation."
                : "⚠️ To use this, run the 0012_events_for_all_guests migration in Supabase, then refresh."}
            </div>
            <div className="il-bulk">
              <select className="il-select" aria-label="Show guests" value={filter} onChange={(e) => setFilter(e.target.value)}>
                {FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <button type="button" className="il-btn main" disabled={!available || toSend === 0} onClick={() => onMarkSent(shown, true)}>
                Mark {toSend} as sent
              </button>
              <button type="button" className="il-btn" disabled={!available || toClear === 0} onClick={() => onMarkSent(shown, false)}>
                Mark {toClear} as not sent
              </button>
            </div>
            <div className="il-list">
              {shown.length === 0 && <div className="il-note">No guests match this selection.</div>}
              {shown.map((g) => (
                <label key={g.id} className="il-row">
                  <input
                    type="checkbox"
                    disabled={!available}
                    checked={!!g.invitation_sent_at}
                    onChange={(e) => onMarkSent([g], e.target.checked)}
                  />
                  <span className="il-name">{g.name}</span>
                  <span className="il-date">{formatSentDate(g.invitation_sent_at)}</span>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
