import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@entipedia/db";
import { users, accounts, sessions } from "@entipedia/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function DebugSessionPage() {
  // Get raw session
  const session = await getServerSession(authOptions as any);
  
  // Check database tables
  let dbStatus = {
    usersCount: 0,
    accountsCount: 0,
    sessionsCount: 0,
    error: null as string | null,
  };

  try {
    const [usersResult] = await db.select({ count: sql<number>`count(*)` }).from(users);
    const [accountsResult] = await db.select({ count: sql<number>`count(*)` }).from(accounts);
    const [sessionsResult] = await db.select({ count: sql<number>`count(*)` }).from(sessions);
    
    dbStatus.usersCount = Number(usersResult?.count || 0);
    dbStatus.accountsCount = Number(accountsResult?.count || 0);
    dbStatus.sessionsCount = Number(sessionsResult?.count || 0);
  } catch (error: any) {
    dbStatus.error = error.message;
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-lg shadow-md p-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            🔍 Session Debug Information
          </h1>
          
          <div className="space-y-6">
            {/* Session Status */}
            <div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">
                Session Status
              </h2>
              <div className="p-4 bg-gray-50 rounded border border-gray-200">
                {session ? (
                  <div>
                    <p className="text-green-600 font-semibold mb-2">✅ Session Found</p>
                    <pre className="text-sm overflow-auto">
                      {JSON.stringify(session, null, 2)}
                    </pre>
                  </div>
                ) : (
                  <p className="text-red-600 font-semibold">❌ No Session Found</p>
                )}
              </div>
            </div>

            {/* Database Status */}
            <div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">
                Database Status
              </h2>
              <div className="p-4 bg-gray-50 rounded border border-gray-200 space-y-2">
                {dbStatus.error ? (
                  <p className="text-red-600">❌ Database Error: {dbStatus.error}</p>
                ) : (
                  <>
                    <p><strong>Users:</strong> {dbStatus.usersCount}</p>
                    <p><strong>Accounts:</strong> {dbStatus.accountsCount}</p>
                    <p><strong>Sessions:</strong> {dbStatus.sessionsCount}</p>
                  </>
                )}
              </div>
            </div>

            {/* Auth Tables Check */}
            <div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">
                Expected Database Tables
              </h2>
              <div className="p-4 bg-blue-50 rounded border border-blue-200">
                <p className="mb-2">NextAuth requires these tables:</p>
                <ul className="list-disc list-inside space-y-1 text-gray-700">
                  <li><code>users</code> - User records</li>
                  <li><code>accounts</code> - OAuth account linkage</li>
                  <li><code>sessions</code> - Active sessions</li>
                  <li><code>verification_tokens</code> - Email verification</li>
                </ul>
              </div>
            </div>

            {/* Troubleshooting */}
            <div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">
                Troubleshooting Steps
              </h2>
              <div className="p-4 bg-yellow-50 rounded border border-yellow-200">
                <ol className="list-decimal list-inside space-y-2 text-gray-700">
                  <li>Check if auth tables exist: <code>bun run db:studio</code></li>
                  <li>Check migrations were applied: <code>bun run db:migrate</code></li>
                  <li>Clear browser cookies and try signing in again</li>
                  <li>Check terminal logs for NextAuth errors</li>
                  <li>Verify DATABASE_URL in .env is correct</li>
                </ol>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-4 pt-4">
              <a
                href="/auth/signin"
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Try Sign In
              </a>
              <a
                href="/test-auth"
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              >
                Test Auth Page
              </a>
              <a
                href="/"
                className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
              >
                Home
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
