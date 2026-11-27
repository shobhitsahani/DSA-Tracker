"use client";

import { useSyncExternalStore } from "react";

import { DEFAULT_REVISION_INTERVALS } from "@/lib/dsa/revision";

const STORAGE_KEY = "dsa-revision-intervals-v1";
const DEFAULT_INTERVALS: number[] = [...DEFAULT_REVISION_INTERVALS];

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedParsed: number[] = DEFAULT_INTERVALS;

export function parseIntervalInput(raw: string): number[] | null {
  const parts = raw
    .split(/[,\s]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => Number(part));

  if (parts.length === 0 || parts.length > 10) return null;
  if (parts.some((n) => !Number.isInteger(n) || n < 1 || n > 365)) return null;

  const sorted = [...new Set(parts)].sort((a, b) => a - b);
  return sorted;
}

function readIntervals(): number[] {
  if (typeof window === "undefined") return DEFAULT_INTERVALS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = DEFAULT_INTERVALS;
      return cachedParsed;
    }
    const parsed: unknown = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
      parsed.every((n) => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 365)
    ) {
      cachedParsed = parsed;
      return cachedParsed;
    }
  } catch {
    // Ignore storage read errors and fall back to defaults.
  }
  cachedParsed = DEFAULT_INTERVALS;
  return cachedParsed;
}

export function saveRevisionIntervals(intervals: number[]): void {
  if (typeof window === "undefined") return;
  const normalized = [...new Set(intervals)]
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 365)
    .sort((a, b) => a - b);
  if (normalized.length === 0) return;

  const serialized = JSON.stringify(normalized);
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore quota errors.
  }
  cachedRaw = serialized;
  cachedParsed = normalized;
  listeners.forEach((listener) => listener());
}

export function resetRevisionIntervals(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  cachedRaw = null;
  cachedParsed = DEFAULT_INTERVALS;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      cachedRaw = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useRevisionIntervals(): number[] {
  return useSyncExternalStore(
    subscribe,
    readIntervals,
    () => DEFAULT_INTERVALS,
  );
}
