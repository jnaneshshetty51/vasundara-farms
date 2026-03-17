import { createTRPCReact } from "@trpc/react-query";
import { httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "@server/api/root";

export const api = createTRPCReact<AppRouter>();

export function createTRPCClient(getToken: () => Promise<string | null>, getSlug: () => string | null) {
  return api.createClient({
    links: [
      httpBatchLink({
        url: `${process.env.EXPO_PUBLIC_API_URL}/api/trpc`,
        transformer: superjson,
        async headers() {
          const token = await getToken();
          const slug = getSlug();
          return {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(slug ? { "x-resort-slug": slug } : {}),
          };
        },
      }),
    ],
  });
}
