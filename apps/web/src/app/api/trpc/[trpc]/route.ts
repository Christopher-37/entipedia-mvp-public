import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { type NextRequest } from "next/server";
import { appRouter } from "@/server/api/root";
import { getSession } from "@/lib/auth";
import { createInnerTRPCContext } from "@/server/api/trpc";
import { type Session } from "next-auth";

// Force dynamic rendering to prevent build-time execution
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handler = async (req: NextRequest) => {
  const session = (await getSession()) as Session | null;

  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: () => createInnerTRPCContext({ session }),
  });
};

export { handler as GET, handler as POST };
