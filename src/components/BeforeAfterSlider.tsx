"use client";

import React, { useState } from "react";

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  title,
}: {
  beforeUrl: string;
  afterUrl: string;
  title: string;
}) {
  const [split, setSplit] = useState(50);

  return (
    <div className="space-y-1.5">
      <div className="relative h-44 w-full overflow-hidden rounded-xl border border-border select-none">
        {/* After (base layer) */}
        <img src={afterUrl} alt={`${title} after`} className="h-full w-full object-cover" />

        {/* Before (clipped overlay) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <img src={beforeUrl} alt={`${title} before`} className="h-full w-full object-cover" />
        </div>

        {/* Divider line */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white shadow-md pointer-events-none"
          style={{ left: `${split}%` }}
        />

        <span className="absolute top-2 left-2 rounded-md bg-black/70 text-white px-2 py-0.5 text-[10px] font-bold">
          BEFORE
        </span>
        <span className="absolute top-2 right-2 rounded-md bg-teal-700/90 text-white px-2 py-0.5 text-[10px] font-bold">
          AFTER
        </span>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <span>Before</span>
        <input
          type="range"
          aria-label={`Before and after comparison slider for ${title}`}
          min={5}
          max={95}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          className="flex-1 h-1.5 accent-primary cursor-ew-resize"
        />
        <span>After</span>
      </div>
    </div>
  );
}
