import "server-only";
import { createCallerFactory, createTRPCContext } from "@/server/api/trpc";
import { appRouter } from "@/server/api/root";
import { type NextRequest } from "next/server";

const createCaller = createCallerFactory(appRouter);

export const createServerSideCaller = async (req?: NextRequest) => {
  const ctx = await createTRPCContext({
    req: req ?? new Request("http://internal") as unknown as NextRequest,
  });
  return createCaller(ctx);
};
