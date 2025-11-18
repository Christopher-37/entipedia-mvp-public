import { Suspense } from "react";
import AuthErrorClient from "./error-client";

export const dynamic = "force-dynamic";

export default function AuthErrorPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading...</div>}>
      <AuthErrorClient />
    </Suspense>
  );
}
 