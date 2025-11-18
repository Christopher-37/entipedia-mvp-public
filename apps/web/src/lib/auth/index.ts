import { getServerSession } from "next-auth/next";
import { type Session } from "next-auth";
import { authOptions } from "./config";

export { authOptions } from "./config";

export async function getSession(): Promise<Session | null> {
  // Type assertion needed due to NextAuth duplicate type definitions in monorepo
  const session = await getServerSession(authOptions as any);
  return session as Session | null;
}

export async function getCurrentUser() {
  const session = await getSession();
  return session?.user;
}
