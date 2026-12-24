import { describe, it, expect } from "vitest";
import { filterInvitations, needsSentUpdate, formatSentDate } from "./invitationLog.js";

const guests = [
  { id: 1, name: "Ann", party: "bride", relationship_group: "family", invitation_sent_at: "2026-12-01T10:00:00Z" },
  { id: 2, name: "Ben", party: "groom", relationship_group: "friends", invitation_sent_at: null },
  { id: 3, name: "Cat", party: "bride", relationship_group: "friends" },
];
const ids = (l) => l.map((g) => g.id);

describe("invitation log", () => {
  it("filters by sent state, side and relationship", () => {
    expect(ids(filterInvitations(guests, "all"))).toEqual([1, 2, 3]);
    expect(ids(filterInvitations(guests, "unsent"))).toEqual([2, 3]);
    expect(ids(filterInvitations(guests, "sent"))).toEqual([1]);
    expect(ids(filterInvitations(guests, "bride"))).toEqual([1, 3]);
    expect(ids(filterInvitations(guests, "friends"))).toEqual([2, 3]);
  });
  it("only changes guests whose state differs, so an earlier sent date is kept", () => {
    expect(ids(needsSentUpdate(guests, true))).toEqual([2, 3]);
    expect(ids(needsSentUpdate(guests, false))).toEqual([1]);
  });
  it("formats the sent date and tolerates none", () => {
    expect(formatSentDate("2026-12-01T10:00:00Z")).toBe("1 Dec 2026");
    expect(formatSentDate(null)).toBe("");
    expect(formatSentDate("nope")).toBe("");
  });
});
