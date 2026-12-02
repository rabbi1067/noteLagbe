"use client";

import { useEffect, useRef } from "react";
import { warmupBackend } from "@/lib/api";

const KEEP_ALIVE_INTERVAL_MS = 4 * 60 * 1000; // 4 minutes (Render sleeps at 15 mins)
const VISIBILITY_REWARM_THRESHOLD_MS = 3 * 60 * 1000; // 3 minutes

/**
 * BackendKeepAlive:
 * 1. Pre-warms the Render backend connection after critical above-the-fold page requests finish.
 * 2. Continuously keeps the backend alive (every 4 min) while a tab is open without prefetching heavy routes.
 */
export default function BackendKeepAlive() {
  const lastPingTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    // Defer initial warmup slightly so primary page data/assets connect cleanly without contention
    const warmupTimer = setTimeout(() => {
      void warmupBackend();
    }, 1500);

    // Heartbeat timer to prevent Render Free Tier from entering cold sleep (15-min limit)
    const intervalId = setInterval(() => {
      void warmupBackend();
      lastPingTimeRef.current = Date.now();
    }, KEEP_ALIVE_INTERVAL_MS);

    // Tab wake-up handler: when user returns to tab after a while, refresh connection
    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        const elapsed = Date.now() - lastPingTimeRef.current;
        if (elapsed > VISIBILITY_REWARM_THRESHOLD_MS) {
          lastPingTimeRef.current = Date.now();
          void warmupBackend();
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearTimeout(warmupTimer);
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return null;
}
