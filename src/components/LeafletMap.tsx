"use client";

import React, { useEffect, useRef } from "react";
import type { MatchExplanation } from "@/types/domain";

interface LeafletMapProps {
  center: { lat: number; lng: number };
  matches: MatchExplanation[];
  onSelectWorker?: (workerId: string) => void;
}

export function LeafletMap({ center, matches, onSelectWorker }: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    let mapInstance: import("leaflet").Map | null = null;

    async function mountMap() {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      // Clear any previous instance
      if (mapRef.current) {
        (mapRef.current as import("leaflet").Map).remove();
        mapRef.current = null;
      }

      mapInstance = L.map(containerRef.current, {
        center: [center.lat, center.lng],
        zoom: 12,
        scrollWheelZoom: false,
      });
      mapRef.current = mapInstance;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(mapInstance);

      // Search center marker
      L.circle([center.lat, center.lng], {
        radius: 3500,
        color: "#0f766e",
        fillColor: "#14b8a6",
        fillOpacity: 0.08,
        weight: 1.5,
      }).addTo(mapInstance);

      matches.forEach((m) => {
        const w = m.worker;
        const marker = L.circleMarker([w.latitude, w.longitude], {
          radius: 9,
          color: "#ffffff",
          weight: 2,
          fillColor: w.availability === "available" ? "#ea580c" : "#0f766e",
          fillOpacity: 0.92,
        }).addTo(mapInstance!);

        marker.bindPopup(
          `<div style="min-width:160px;font-family:system-ui,sans-serif">
            <strong>${w.fullName}</strong><br/>
            <span style="color:#0f766e;font-weight:600">${w.trade}</span> • ${m.matchPercentage}% match<br/>
            <span style="font-size:12px">${w.locality}, ${w.city} (${m.distanceKm} km)</span><br/>
            <span style="font-size:12px">Trust Score: <b>${w.trustScore}/100</b></span>
          </div>`
        );

        marker.on("click", () => {
          onSelectWorker?.(w.id);
        });
      });

      if (matches.length > 0) {
        const bounds = L.latLngBounds(
          matches.slice(0, 8).map((m) => [m.worker.latitude, m.worker.longitude] as [number, number])
        );
        bounds.extend([center.lat, center.lng]);
        mapInstance.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
      }
    }

    mountMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        (mapRef.current as import("leaflet").Map).remove();
        mapRef.current = null;
      }
    };
  }, [center.lat, center.lng, matches, onSelectWorker]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-border bg-muted">
      <div ref={containerRef} className="h-[320px] sm:h-[380px] w-full z-10" />
      <div className="px-3 py-2 bg-card/95 border-t border-border text-[11px] text-muted-foreground flex flex-wrap items-center justify-between gap-2">
        <span>
          Privacy-aware pins: neighborhood-level coordinates shown unless worker explicitly consents to live GPS.
        </span>
        <span className="font-medium text-foreground">OpenStreetMap + Leaflet</span>
      </div>
    </div>
  );
}
