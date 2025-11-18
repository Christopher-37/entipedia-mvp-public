import { Suspense } from "react";
import SignInClient from "./signin-client";

export const dynamic = "force-dynamic";

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading...</div>}>
      <SignInClient />
    </Suspense>
  );
}
