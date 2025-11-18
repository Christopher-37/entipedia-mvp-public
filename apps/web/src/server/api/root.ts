import { createTRPCRouter } from "./trpc";
import { projectRouter } from "./routers/project";
import { clientRouter } from "./routers/client";
import { fileRouter } from "./routers/file";

/**
 * This is the primary router for your server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  project: projectRouter,
  clients: clientRouter, // Renamed to 'clients' to avoid tRPC reserved word conflict
  file: fileRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;
