import Link from "next/link";

/**
 * `/` → `/dashboard`. A static page (works on any host, before JavaScript
 * loads): React hoists the <meta> refresh into <head>; the link is a fallback.
 */
export default function HomePage() {
  return (
    <>
      <meta httpEquiv="refresh" content="0;url=/dashboard" />
      <p className="p-6 text-muted-foreground">
        Opening your dashboard…{" "}
        <Link href="/dashboard" className="font-medium text-foreground underline underline-offset-4">
          Continue
        </Link>
      </p>
    </>
  );
}
