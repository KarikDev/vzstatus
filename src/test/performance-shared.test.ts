import { describe, expect, it } from "vitest";
import {
  getDisplayPresentation,
  getRemainingSeconds,
  performanceSnapshotSchema,
} from "@/lib/performance-shared";

function snapshot(overrides: Record<string, unknown> = {}) {
  return performanceSnapshotSchema.parse({
    id: "live",
    current_performance_state: "READY",
    previous_performance_state: "PREPARING_NEXT_SONG",
    technical_problem_active: false,
    technical_problem_code: null,
    technical_problem_message: null,
    controller_blocker_active: false,
    controller_blocker_message: null,
    controller_blocker_at: null,
    countdown_active: false,
    countdown_duration: 0,
    countdown_ends_at: null,
    countdown_id: null,
    revision: 1,
    updated_at: "2026-12-19T00:00:00.000Z",
    server_time: "2026-12-19T00:00:00.000Z",
    ...overrides,
  });
}

describe("actor display rules", () => {
  it("forces RED and hides the incident from actors during a technical problem", () => {
    const view = getDisplayPresentation(
      snapshot({
        current_performance_state: "PERFORMANCE_RUNNING",
        technical_problem_active: true,
        technical_problem_message: "MIXER MÁ TECHNICKÝ PROBLÉM",
      }),
      0,
      false,
    );

    expect(view).toEqual({ color: "red", text: "PRIPRAVUJEM ĎALŠIU PESNIČKU" });
  });

  it("keeps actors on blinking YELLOW while a long countdown runs", () => {
    const view = getDisplayPresentation(
      snapshot({
        countdown_active: true,
        countdown_duration: 5,
        countdown_ends_at: "2026-12-19T00:00:05.000Z",
        countdown_id: "4d2a50f0-af49-438a-b5e4-f4d3ae8a10c3",
      }),
      4,
      true,
    );

    expect(view).toEqual({ color: "yellow-dark", text: "PRIPRAVENÝ, ČAKÁM", remainingSeconds: 4 });
  });

  it("shows GREEN only for the running performance state", () => {
    const view = getDisplayPresentation(snapshot({ current_performance_state: "PERFORMANCE_RUNNING" }), 0, false);
    expect(view).toEqual({ color: "green", text: "ŠTART" });
  });
});

describe("server timestamp countdown", () => {
  it("rounds up remaining seconds and never returns a negative value", () => {
    expect(getRemainingSeconds("2026-12-19T00:00:05.000Z", Date.parse("2026-12-19T00:00:01.200Z"))).toBe(4);
    expect(getRemainingSeconds("2026-12-19T00:00:05.000Z", Date.parse("2026-12-19T00:00:06.200Z"))).toBe(0);
  });
});
