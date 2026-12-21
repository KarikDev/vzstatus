import { describe, expect, it } from "vitest";
import { cueItemsSchema, visiblePerformanceEvents, getDisplayPresentation, getDisplayTestColor, getRemainingSeconds, isCountdownBlinking, performanceSnapshotSchema } from "@/lib/performance-shared";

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
  it("shows RGB combinations for 5s, black 1s, purple 3s, black 1s, then live", () => {
    const start = "2026-12-19T00:00:00.000Z";
    const now = Date.parse(start);
    const colors = ["rgb-red", "rgb-green", "rgb-blue", "rgb-yellow", "cyan", "magenta", "white"];
    colors.forEach((color, index) => {
      expect(getDisplayTestColor(start, now + Math.ceil(index * 5000 / 7))).toBe(color);
    });
    expect(getDisplayTestColor(start, now + 4999)).toBe("white");
    expect(getDisplayTestColor(start, now + 5000)).toBe("black");
    expect(getDisplayTestColor(start, now + 5999)).toBe("black");
    expect(getDisplayTestColor(start, now + 6000)).toBe("purple");
    expect(getDisplayTestColor(start, now + 8999)).toBe("purple");
    expect(getDisplayTestColor(start, now + 9000)).toBe("black");
    expect(getDisplayTestColor(start, now + 9999)).toBe("black");
    expect(getDisplayTestColor(start, now + 10000)).toBeNull();
  });
});

describe("cue list rules", () => {
  it("hides all cue events when disabled", () => {
    const events = [{ event_type: "CUE_CHANGED" }, { event_type: "CONTROLLER_BLOCKER" }];
    expect(visiblePerformanceEvents(events, false)).toEqual([{ event_type: "CONTROLLER_BLOCKER" }]);
    expect(visiblePerformanceEvents(events, true)).toEqual(events);
  });
  it("rejects duplicate and blank cue titles", () => {
    expect(cueItemsSchema.safeParse(["Party", "Party"]).success).toBe(false);
    expect(cueItemsSchema.safeParse([" "]).success).toBe(false);
    expect(cueItemsSchema.parse(["Party", "Hra s ludma"])).toEqual(["Party", "Hra s ludma"]);
  });
});
