"use client";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { emptyDraft, areaSizes, type Draft } from "@/lib/draft";
import type { LatLng, Place } from "@/lib/places";
import { routes } from "@/lib/constants";
import type { Result } from "@/lib/types";
import { toast } from "./toaster";

/** A value kept in this browser and shared by every component that uses it. */
function saved<T>(key: string, read: (raw: string) => T | null) {
  const listeners = new Set<() => void>();
  let memory: string | null = null;
  let last: { raw: string | null; value: T | null } = { raw: null, value: null };
  const get = () => {
    try {
      return localStorage.getItem(key) ?? memory;
    } catch {
      return memory;
    }
  };
  const set = (value: T | null) => {
    memory = value === null ? null : JSON.stringify(value);
    try {
      if (memory === null) localStorage.removeItem(key);
      else localStorage.setItem(key, memory);
    } catch {}
    listeners.forEach((l) => l());
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return () => {
    const raw = useSyncExternalStore(subscribe, get, () => null);
    if (raw !== last.raw) {
      let value: T | null = null;
      try {
        value = raw ? read(raw) : null;
      } catch {}
      last = { raw, value };
    }
    return [last.value, set] as const;
  };
}

export const useMyPlace = saved<Place>("tvc-my-place", (raw) => {
  const p = JSON.parse(raw);
  return typeof p?.lat === "number" && typeof p?.lng === "number" ? p : null;
});
const useSavedDraft = saved<Draft>("tvc-organise-draft", (raw) => {
  const d = { ...emptyDraft, ...JSON.parse(raw) };
  if (!areaSizes.includes(d.areaSize)) d.areaSize = "place";
  return d;
});
export function useDraft() {
  const [draft, set] = useSavedDraft();
  const current = draft ?? emptyDraft;
  return { draft: current, hasDraft: draft !== null, update: (part: Partial<Draft>) => set({ ...current, ...part }), discard: () => set(null) };
}

export const locate = () =>
  new Promise<LatLng>((ok, no) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return no();
    navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => no(), { timeout: 8000, maximumAge: 600000 });
  });
/** A fresh, precise reading, for check-in. */
export const locateNow = () =>
  new Promise<LatLng>((ok, no) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return no();
    navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => no(), { timeout: 15000, maximumAge: 0, enableHighAccuracy: true });
  });

/** Shows what went wrong, and takes signed-out people to the join page and back again. */
/** What we show when a request never reached the server. */
export const offline: { ok: false; error: string; fields?: Record<string, string> } = { ok: false, error: "That didn't go through. Check your connection and try again." };

export function useProblem() {
  const router = useRouter();
  return (r: Extract<Result, { ok: false }>, next?: string) => {
    toast(r.error);
    if (r.signIn) router.push(`${routes.join}?next=${encodeURIComponent(next ?? window.location.pathname + window.location.search)}`);
  };
}
