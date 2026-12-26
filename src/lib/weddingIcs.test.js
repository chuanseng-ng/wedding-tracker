import { describe, it, expect } from "vitest";
import { buildWeddingIcs } from "./weddingIcs.js";

const W = {
  id: "abc-123",
  wedding_date: "2027-12-12",
  ceremony_time: "11:00",
  dinner_time: "12:00:00",
  wedding_timezone: "Asia/Singapore",
  bride_name: "Mei",
  groom_name: "Wei",
  venue_name: "Grand Hall",
  venue_address: "123 Wedding Ave",
};
const now = new Date("2026-12-26T01:02:03Z");
// Undo folding, so assertions see whole content lines.
const ics = (over = {}, summary) => buildWeddingIcs({ ...W, ...over }, summary, now);
const lines = (over, summary) => ics(over, summary).replace(/\r\n /g, "").trimEnd().split("\r\n");
const times = (over) => lines(over).filter((l) => /^DT(START|END)/.test(l));

describe("buildWeddingIcs", () => {
  it("returns null without a wedding date", () => {
    expect(buildWeddingIcs({})).toBe(null);
    expect(buildWeddingIcs(null)).toBe(null);
  });

  it("is a complete single-event calendar", () => {
    expect(lines()).toEqual([
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//WeddingTracker//EN", "BEGIN:VEVENT",
      "UID:abc-123-wedding@weddingtracker", "DTSTAMP:20261226T010203Z",
      "DTSTART:20271212T030000Z", "DTEND:20271212T070000Z",
      "SUMMARY:Mei & Wei's Wedding", "LOCATION:Grand Hall\\, 123 Wedding Ave",
      "END:VEVENT", "END:VCALENDAR",
    ]);
    expect(ics().endsWith("\r\n")).toBe(true);
  });

  it("ends 3 hours after the last start time, crossing midnight if needed", () => {
    expect(times({ dinner_time: null })).toEqual(["DTSTART:20271212T030000Z", "DTEND:20271212T060000Z"]);
    expect(times({ ceremony_time: "" })).toEqual(["DTSTART:20271212T040000Z", "DTEND:20271212T070000Z"]);
    expect(times({ dinner_time: "22:30" })).toEqual(["DTSTART:20271212T030000Z", "DTEND:20271212T173000Z"]);
  });

  it("covers both when the meal comes before the ceremony", () => {
    expect(times({ ceremony_time: "15:00" })).toEqual(["DTSTART:20271212T040000Z", "DTEND:20271212T100000Z"]);
  });

  it("follows the zone's daylight saving on the day", () => {
    const at = (wedding_date) => times({ wedding_date, wedding_timezone: "Europe/London" })[0];
    expect(at("2027-01-10")).toBe("DTSTART:20270110T110000Z");
    expect(at("2027-07-10")).toBe("DTSTART:20270710T100000Z");
    // Clocks go forward at 01:00 UTC on 28 March 2027.
    expect(at("2027-03-28")).toBe("DTSTART:20270328T100000Z");
  });

  it("keeps plain local times when the zone is missing or unknown", () => {
    for (const wedding_timezone of [undefined, "", "Mars/Base"]) {
      expect(times({ wedding_timezone })).toEqual(["DTSTART:20271212T110000", "DTEND:20271212T150000"]);
    }
  });

  it("is an all-day event when no times are set, ending the next day", () => {
    const none = { ceremony_time: null, dinner_time: "" };
    expect(times(none)).toEqual(["DTSTART;VALUE=DATE:20271212", "DTEND;VALUE=DATE:20271213"]);
    expect(times({ ...none, wedding_date: "2026-12-31" })[1]).toBe("DTEND;VALUE=DATE:20270101");
  });

  it("puts a multi-line address on one line and escapes free text", () => {
    expect(lines({ venue_address: "Blk 1; Unit 2\r\n\n Back\\slash St \nSingapore" }))
      .toContain("LOCATION:Grand Hall\\, Blk 1\\; Unit 2\\, Back\\\\slash St\\, Singapore");
    expect(lines({ venue_name: "", venue_address: null }).some((l) => l.startsWith("LOCATION"))).toBe(false);
  });

  it("folds at 75 bytes without splitting a character", () => {
    const venue_address = "新加坡乌节路💒".repeat(20);
    const raw = ics({ venue_address });
    for (const l of raw.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(lines({ venue_address })).toContain(`LOCATION:Grand Hall\\, ${venue_address}`);
  });

  it("honours name order and uses the given title when names are missing", () => {
    expect(lines({ name_order: "groom_first" })).toContain("SUMMARY:Wei & Mei's Wedding");
    expect(lines({ bride_name: "", groom_name: "" }, "婚禮")).toContain("SUMMARY:婚禮");
  });
});
