import { createTRPCRouter, staffProcedure } from "@/server/api/trpc";
import { z } from "zod";

// TODO: Full implementation in Phase 2+
export const paymentRouter = createTRPCRouter({
  list: staffProcedure.query(async ({ ctx }) => {
    return [];
  }),
});
