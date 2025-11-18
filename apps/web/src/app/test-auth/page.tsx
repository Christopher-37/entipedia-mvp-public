import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function TestAuthPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/auth/signin");
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-md p-8">
        <h1 className="text-3xl font-bold text-green-600 mb-4">
          ✅ Authentication Working!
        </h1>
        
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-700">User Info:</h2>
            <div className="mt-2 p-4 bg-gray-50 rounded border border-gray-200">
              <p><strong>ID:</strong> {user.id}</p>
              <p><strong>Name:</strong> {user.name || "Not provided"}</p>
              <p><strong>Email:</strong> {user.email || "Not provided"}</p>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200">
            <h2 className="text-lg font-semibold text-gray-700 mb-2">
              What&apos;s working:
            </h2>
            <ul className="list-disc list-inside space-y-1 text-gray-600">
              <li>GitHub OAuth authentication ✅</li>
              <li>Session management ✅</li>
              <li>User data retrieval ✅</li>
              <li>Protected pages (you&apos;re on one!) ✅</li>
              <li>All API routes are also protected ✅</li>
            </ul>
          </div>

          <div className="pt-4 flex gap-4">
            <a
              href="/auth/signin"
              className="px-4 py-2 bg-gray-900 text-white rounded hover:bg-gray-800"
            >
              Sign In Page
            </a>
            <a
              href="/"
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Go Home
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
