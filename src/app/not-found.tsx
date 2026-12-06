import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <div className="inline-flex h-14 w-14 rounded-2xl bg-teal-100 dark:bg-teal-950 text-primary items-center justify-center font-extrabold text-xl">
        404
      </div>
      <h1 className="text-2xl font-bold">Page Not Found</h1>
      <p className="text-sm text-muted-foreground">
        The worker profile, passport, or page you requested could not be found on KAAM-SETU.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <Link
          href="/"
          className="rounded-xl bg-primary text-primary-foreground px-5 py-2.5 text-sm font-bold"
        >
          Go Home
        </Link>
        <Link
          href="/discover"
          className="rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-bold"
        >
          Discover Workers
        </Link>
      </div>
    </div>
  );
}
