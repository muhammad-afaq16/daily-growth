import type { Metadata } from "next";
import { ResetPasswordFeature } from "@/features/auth/reset-password";

export const metadata: Metadata = { title: "New password" };

export default function ResetPasswordPage() {
  return <ResetPasswordFeature />;
}
