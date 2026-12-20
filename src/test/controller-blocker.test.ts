import { expect, it, vi } from "vitest";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn().mockResolvedValue({ error: null }) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc } }));
vi.mock("@lovable.dev/workflows-sdk", () => ({ startRun: vi.fn() }));
vi.mock("@/lib/workflows/performance-countdown", () => ({ performanceCountdown: {} }));
import { reportControllerBlockerAlert } from "@/lib/performance.server";
it("Controller blocker uses one atomic action for alert, countdown cancellation and preparation", async () => {
  await expect(reportControllerBlockerAlert()).resolves.toEqual({ ok: true });
  expect(rpc.mock.calls).toEqual([["report_controller_blocker"]]);
});
