import type { Metadata } from "next";
import { AuthCallbackFeature } from "@/features/auth/callback";

export const metadata: Metadata = { title: "Confirming email" };

export default function AuthCallbackPage() {
  return <AuthCallbackFeature />;
}
