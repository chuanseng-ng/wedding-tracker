// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import WeddingSetupTab from "./WeddingSetupTab.jsx";

afterEach(cleanup);

const wedding = { bride_name: "B", groom_name: "G", venue_name: "Hall", wedding_date: "2027-12-12" };
const events = []; // stable, as in the app
const saveButton = () => screen.getByRole("button", { name: /save wedding details|save details|^save$/i });

describe("WeddingSetupTab additional guests", () => {
  it("shows the defaults and saves a changed limit", () => {
    const onSave = vi.fn();
    render(<WeddingSetupTab wedding={{ ...wedding, plus_one_limits: {} }} events={events} onSave={onSave} showToast={() => {}} />);
    expect(screen.getByLabelText("family").value).toBe("6");
    expect(screen.getByLabelText("colleagues").value).toBe("0");
    fireEvent.change(screen.getByLabelText("colleagues"), { target: { value: "1" } });
    fireEvent.click(saveButton());
    expect(onSave.mock.calls[0][0].plus_one_limits).toEqual({ family: 6, friends: 6, colleagues: 1, other: 6 });
  });

  it("stays off, and saves the rest, before the migration has run", () => {
    const onSave = vi.fn();
    render(<WeddingSetupTab wedding={wedding} events={events} onSave={onSave} showToast={() => {}} />);
    expect(screen.getByLabelText("colleagues").disabled).toBe(true);
    fireEvent.click(saveButton());
    expect(onSave.mock.calls[0][0].plus_one_limits).toBeUndefined();
  });
});
