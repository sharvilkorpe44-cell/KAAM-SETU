"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  Compass,
  GitCompare,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { LeafletMap } from "@/components/LeafletMap";
import { INDIA_LOCATIONS } from "@/lib/geo";
import type { MatchExplanation } from "@/types/domain";

const TRADES = [
  "All",
  "Plumber",
  "Electrician",
  "Mason",
  "Carpenter",
  "Painter",
  "Welder",
  "Tile Setter",
  "AC Technician",
  "General Construction",
];

function DiscoverContent() {
  const tPages = useTranslations("pages");
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useApp();

  const [trade, setTrade] = useState(searchParams.get("trade") || "Plumber");
  const [location, setLocation] = useState(searchParams.get("location") || "Hadapsar");
  const [queryText, setQueryText] = useState(searchParams.get("q") || "");
  const [availability, setAvailability] = useState("All");
  const [workType, setWorkType] = useState("All");
  const [minTrust, setMinTrust] = useState(0);
  const [minRating, setMinRating] = useState(0);
  const [minExp, setMinExp] = useState(0);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [center, setCenter] = useState({ lat: 18.5089, lng: 73.9259 });
  const [matches, setMatches] = useState<MatchExplanation[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchWorkers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (trade !== "All") params.set("trade", trade);
      if (location) params.set("location", location);
      if (queryText.trim()) params.set("q", queryText.trim());
      if (availability !== "All") params.set("availability", availability);
      if (workType !== "All") params.set("workType", workType);
      if (minTrust > 0) params.set("minTrust", String(minTrust));
      if (minRating > 0) params.set("minRating", String(minRating));
      if (minExp > 0) params.set("minExp", String(minExp));
      if (coords) {
        params.set("lat", String(coords.lat));
        params.set("lng", String(coords.lng));
      }

      const res = await fetch(`/api/workers?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setMatches(data.workers || []);
        if (data.searchCenter) setCenter(data.searchCenter);
      }
    } finally {
      setLoading(false);
    }
  }, [availability, coords, location, minExp, minRating, minTrust, queryText, trade, workType]);

  useEffect(() => {
    fetchWorkers();
  }, [fetchWorkers]);

  const handleUseBrowserGps = () => {
    if (!("geolocation" in navigator)) {
      toast({ title: "Geolocation unavailable", description: "Select a city/locality manually." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast({ title: "Using Your Current Location (Consent Granted)", variant: "success" });
      },
      () => {
        toast({
          title: "Location permission declined",
          description: "Using manual locality selection instead.",
        });
      }
    );
  };

  const toggleCompare = (workerId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(workerId)) return prev.filter((x) => x !== workerId);
      if (prev.length >= 3) {
        toast({ title: "Max 3 workers can be compared side-by-side" });
        return prev;
      }
      return [...prev, workerId];
    });
  };

  const handleQuickShortlist = async (workerId: string) => {
    const res = await fetch("/api/pipeline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobId: "job_01",
        workerId,
        initialStatus: "shortlisted",
        coverNote: "Shortlisted via Explainable Discovery Search",
      }),
    });
    if (res.ok) {
      toast({
        title: "Worker Shortlisted!",
        description: "Added to Hiring Pipeline for Hadapsar job.",
        variant: "success",
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            AI Agent 3 • Explainable Hyperlocal Matching
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            {tPages("discoverTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {tPages("discoverSubtitle")}
          </p>
        </div>

        {compareIds.length >= 2 && (
          <button
            type="button"
            onClick={() => router.push(`/compare?ids=${compareIds.join(",")}`)}
            className="inline-flex items-center gap-2 rounded-xl bg-secondary text-secondary-foreground px-4 py-2.5 text-sm font-bold shadow"
          >
            <GitCompare className="h-4 w-4" />
            Compare ({compareIds.length}) Workers
          </button>
        )}
      </div>

      {/* Filters & Search Bar */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-4">
        <div className="grid md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 absolute left-3.5 top-3.5 text-muted-foreground" />
            <input
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="e.g. leaking bathroom pipe, MCB box, modular kitchen"
              className="w-full h-11 rounded-xl border border-input bg-background pl-10 pr-3 text-sm"
            />
          </div>

          <select
            aria-label="Filter by trade"
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            className="md:col-span-3 h-11 rounded-xl border border-input bg-background px-3 text-sm font-medium"
          >
            {TRADES.map((t) => (
              <option key={t} value={t}>{t === "All" ? "All Trades" : t}</option>
            ))}
          </select>

          <select
            aria-label="Select locality"
            value={location}
            onChange={(e) => {
              setCoords(null);
              setLocation(e.target.value);
            }}
            className="md:col-span-2 h-11 rounded-xl border border-input bg-background px-3 text-sm font-medium"
          >
            {INDIA_LOCATIONS.map((loc) => (
              <option key={`${loc.city}-${loc.locality}`} value={loc.locality}>
                {loc.locality}, {loc.city}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleUseBrowserGps}
            className="md:col-span-2 h-11 rounded-xl border border-primary/40 bg-primary/10 text-primary text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Compass className="h-4 w-4" />
            Near Me (GPS)
          </button>
        </div>

        {/* Secondary Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-border text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Availability</span>
            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full h-9 rounded-lg border border-input bg-background px-2"
            >
              <option value="All">Any</option>
              <option value="available">Available Now</option>
              <option value="busy">Busy</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Work Type</span>
            <select
              value={workType}
              onChange={(e) => setWorkType(e.target.value)}
              className="w-full h-9 rounded-lg border border-input bg-background px-2"
            >
              <option value="All">Any Type</option>
              <option value="daily">Daily Wage</option>
              <option value="contract">Fixed Contract</option>
              <option value="hourly">Hourly</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Min Trust Score: {minTrust}</span>
            <input
              type="range"
              min={0}
              max={90}
              step={10}
              value={minTrust}
              onChange={(e) => setMinTrust(Number(e.target.value))}
              className="w-full"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Min Rating</span>
            <select
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="w-full h-9 rounded-lg border border-input bg-background px-2"
            >
              <option value={0}>Any Rating</option>
              <option value={4}>4.0★ &amp; up</option>
              <option value={4.5}>4.5★ &amp; up</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Min Experience</span>
            <select
              value={minExp}
              onChange={(e) => setMinExp(Number(e.target.value))}
              className="w-full h-9 rounded-lg border border-input bg-background px-2"
            >
              <option value={0}>Any Experience</option>
              <option value={3}>3+ years</option>
              <option value={5}>5+ years</option>
              <option value={8}>8+ years</option>
            </select>
          </label>
        </div>
      </div>

      {/* Interactive Leaflet Map */}
      <LeafletMap
        center={center}
        matches={matches}
        onSelectWorker={(id) => router.push(`/workers/${id}`)}
      />

      {/* Match Results */}
      {loading ? (
        <div className="grid md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-56 rounded-2xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-3">
          <h2 className="font-bold text-lg">No workers matched these strict filters</h2>
          <p className="text-sm text-muted-foreground">Try lowering the Trust Score slider or switching trade to All.</p>
          <button
            type="button"
            onClick={() => {
              setTrade("All");
              setAvailability("All");
              setWorkType("All");
              setMinTrust(0);
              setMinRating(0);
              setMinExp(0);
              setQueryText("");
            }}
            className="rounded-xl bg-primary text-primary-foreground px-4 py-2 text-xs font-bold"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {matches.map((m) => {
            const w = m.worker;
            const isCompared = compareIds.includes(w.id);
            return (
              <div
                key={w.id}
                className="rounded-2xl border border-border bg-card p-5 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <img
                        src={w.avatarUrl}
                        alt={w.fullName}
                        className="h-14 w-14 rounded-2xl border border-border object-cover"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/workers/${w.id}`}
                            className="font-bold text-base hover:text-primary hover:underline"
                          >
                            {w.fullName}
                          </Link>
                          {w.simulatedEkycVerified && (
                            <ShieldCheck className="h-4 w-4 text-emerald-600" />
                          )}
                        </div>
                        <div className="text-xs font-semibold text-primary">
                          {w.trade} • {w.experienceYears} yrs • ₹{w.dailyRateInr}/day
                        </div>
                        <div className="text-xs text-muted-foreground inline-flex items-center gap-1 mt-0.5">
                          <MapPin className="h-3 w-3" />
                          {w.locality}, {w.city} • {m.distanceKm} km away
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-200 px-2.5 py-1 text-xs font-extrabold">
                        {m.matchPercentage}% Match
                      </div>
                      <div className="text-[11px] font-semibold text-muted-foreground mt-1">
                        Trust {w.trustScore}/100
                      </div>
                    </div>
                  </div>

                  {/* Explainable Match Reasons */}
                  <div className="rounded-xl bg-muted/50 p-3 space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Why {w.fullName.split(" ")[0]} Matches
                    </div>
                    <ul className="space-y-1">
                      {m.reasons.map((r, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-xs">
                          <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Relevant Portfolio Thumbnail Strip */}
                  {m.relevantPortfolio.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {m.relevantPortfolio.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center gap-2 rounded-lg border border-border bg-background pr-2.5 overflow-hidden shrink-0"
                        >
                          <img src={p.imageUrl} alt={p.title} className="h-9 w-12 object-cover" />
                          <span className="text-[11px] font-medium truncate max-w-[140px]">
                            {p.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-saffron-600">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {w.ratingAvg.toFixed(1)} ({w.ratingCount})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                        w.availability === "available"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {w.availability}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCompare(w.id)}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                        isCompared
                          ? "bg-secondary text-secondary-foreground border-secondary"
                          : "border-border hover:bg-muted"
                      }`}
                    >
                      {isCompared ? "Comparing ✓" : "+ Compare"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickShortlist(w.id)}
                      className="px-3 py-1.5 rounded-xl border border-primary text-primary text-xs font-bold hover:bg-primary/10"
                    >
                      Shortlist
                    </button>
                    <Link
                      href={`/workers/${w.id}`}
                      className="px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
                    >
                      Profile
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-12 text-sm">Loading Worker Discovery...</div>}>
      <DiscoverContent />
    </Suspense>
  );
}
