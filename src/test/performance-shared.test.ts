import { describe, expect, it } from "vitest";
import { getDisplayPresentation, getDisplayTestColor, getRemainingSeconds, isCountdownBlinking, performanceSnapshotSchema } from "@/lib/performance-shared";

function snapshot(overrides: Record<string, unknown> = {}) {
  return performanceSnapshotSchema.parse({
    id: "live", current_performance_state: "READY", previous_performance_state: "PREPARING_NEXT_SONG",
    technical_problem_active: false, technical_problem_code: null, technical_problem_message: null,
    controller_blocker_active: false, controller_blocker_message: null, controller_blocker_at: null,
    countdown_active: false, countdown_duration: 0, countdown_ends_at: null, countdown_id: null,
    revision: 1, updated_at: "2026-12-19T00:00:00.000Z", server_time: "2026-12-19T00:00:00.000Z", ...overrides,
  });
}

describe("actor display rules", () => {
  it("shows only RED during an incident", () => {
    expect(getDisplayPresentation(snapshot({ technical_problem_active: true }), 0, false)).toEqual({ color: "red" });
  });
  it.each([1, 3, 5])("blinks from 3 seconds for a %s-second countdown", (duration) => {
    expect(isCountdownBlinking(duration, 4)).toBe(false);
    expect(isCountdownBlinking(duration, 3)).toBe(true);
    expect(isCountdownBlinking(duration, 0)).toBe(false);
  });
  it("blinks from 5 seconds for a longer countdown", () => {
    expect(isCountdownBlinking(10, 6)).toBe(false);
    expect(isCountdownBlinking(10, 5)).toBe(true);
  });
  it("blinks to black, not a darker yellow", () => {
    expect(getDisplayPresentation(snapshot({ countdown_active: true, countdown_duration: 5 }), 3, true)).toEqual({ color: "black" });
  });
  it("shows GREEN immediately at the deadline", () => {
    expect(getDisplayPresentation(snapshot({ countdown_active: true }), 1, true, true)).toEqual({ color: "green" });
    expect(getRemainingSeconds("2026-12-19T00:00:05.000Z", Date.parse("2026-12-19T00:00:05.000Z"))).toBe(0);
  });
  it("rounds up positive remaining time", () => {
    expect(getRemainingSeconds("2026-12-19T00:00:05.000Z", Date.parse("2026-12-19T00:00:01.200Z"))).toBe(4);
  });
  it("flashes colors for 2s, black for 1s, purple for 2s, then returns to live", () => {
    const start = "2026-12-19T00:00:00.000Z";
    const now = Date.parse(start);
    expect(getDisplayTestColor(start, now)).toBe("red");
    expect(getDisplayTestColor(start, now + 334)).toBe("yellow");
    expect(getDisplayTestColor(start, now + 667)).toBe("green");
    expect(getDisplayTestColor(start, now + 1999)).toBe("green");
    expect(getDisplayTestColor(start, now + 2000)).toBe("black");
    expect(getDisplayTestColor(start, now + 2999)).toBe("black");
    expect(getDisplayTestColor(start, now + 3000)).toBe("purple");
    expect(getDisplayTestColor(start, now + 4999)).toBe("purple");
    expect(getDisplayTestColor(start, now + 5000)).toBeNull();
  });
});
