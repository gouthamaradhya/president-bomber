"use client";

import { useEffect, useRef } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";

/**
 * Subscribes to realtime changes on the non-secret tables and calls `onChange`
 * whenever something happens. Also polls on an interval as a fallback when
 * realtime is unavailable.
 */
export function useRealtimeRefresh(onChange: () => void, pollMs = 5000) {
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    const sb = getBrowserClient();
    let channel: ReturnType<NonNullable<typeof sb>["channel"]> | null = null;

    if (sb) {
      channel = sb
        .channel("pb-realtime")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "game_state" },
          () => cb.current(),
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "players" },
          () => cb.current(),
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "room_state" },
          () => cb.current(),
        )
        .subscribe();
    }

    const interval = setInterval(() => cb.current(), pollMs);

    return () => {
      clearInterval(interval);
      if (channel && sb) sb.removeChannel(channel);
    };
  }, [pollMs]);
}
