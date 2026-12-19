import { createWorkflow } from "@lovable.dev/workflows-sdk";
import { z } from "zod";
import {
  completeCountdownForWorkflow,
  readCountdownForWorkflow,
} from "./countdown.server";

export const performanceCountdown = createWorkflow({
  id: "performance-countdown",
  version: "v1",
  description: "Dokončí odpočet vystúpenia v čase uloženom serverom.",
  input: z.object({ countdownId: z.string().uuid() }),
  output: z.object({ completed: z.boolean() }),
}).handler(async (ctx) => {
  const endsAt = await ctx.step(
    "read-countdown",
    () => readCountdownForWorkflow(ctx.input.countdownId),
    {
      meta: {
        title: "Načítať čas odpočtu",
        description: "Načíta aktívny odpočet a jeho serverový čas ukončenia. Zrušený alebo nahradený odpočet už ďalej nepokračuje.",
      },
    },
  );

  if (!endsAt) return { completed: false };

  await ctx.sleepUntil(Date.parse(endsAt), {
    id: "wait-for-countdown-end",
    meta: {
      title: "Počkať na koniec odpočtu",
      description: "Čaká do serverového času ukončenia aktuálneho odpočtu, aj keď sú zariadenia odpojené.",
    },
  });

  const completed = await ctx.step(
    "complete-countdown",
    () => completeCountdownForWorkflow(ctx.input.countdownId),
    {
      retry: { maxAttempts: 3, backoff: "exponential", baseMs: 500 },
      meta: {
        title: "Spustiť vystúpenie",
        description: "Po skončení správneho odpočtu prepne vystúpenie na ŠTART. Zrušený odpočet alebo aktívny technický problém nespustí vystúpenie.",
      },
    },
  );

  return { completed };
});
