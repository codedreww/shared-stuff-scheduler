import { useEffect, useState } from "react";

/**
 * The current time, refreshed every minute so "now" lines and phases stay
 * right while the app is left open. Use this instead of `new Date()` in render.
 */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
