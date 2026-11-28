import type { Metadata } from "next";
import DesignSystemFeature from "@/features/design-system";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false },
};

/** Internal reference page (not in navigation). */
export default function DesignSystemPage() {
  return <DesignSystemFeature />;
}
