import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginFeature } from "@/features/auth/login";
import { AuthLoading } from "@/features/auth/shared";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  // Reads ?next= / ?mode=, so it renders on the client inside Suspense.
  return (
    <Suspense fallback={<AuthLoading />}>
      <LoginFeature />
    </Suspense>
  );
}
