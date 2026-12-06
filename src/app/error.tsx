"use client";

import React from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">
        {error.message || "An unexpected error occurred while loading KAAM-SETU."}
      </p>
      <div className="flex justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-xl bg-primary text-primary-foreground px-5 py-2.5 text-sm font-bold"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-bold"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}
