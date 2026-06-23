"use client";

import { useEffect, useState } from "react";
import type { GameState } from "@/lib/game/types";

export function RoundTimer({ game }: { game: GameState | null }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  if (!game) {
    return (
      <div className="text-center">
        <div className="text-2xl font-bold">—</div>
      </div>
    );
  }

  let label = "Lobby";
  let value = "Waiting";
  let urgent = false;

  if (game.status === "in_round" && game.round_ends_at) {
    const ms = new Date(game.round_ends_at).getTime() - now;
    const total = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(total / 60)
      .toString()
      .padStart(2, "0");
    const s = (total % 60).toString().padStart(2, "0");
    value = `${m}:${s}`;
    label = `Round ${game.current_round} / ${game.round_count}`;
    urgent = ms < 60_000;
  } else if (game.status === "between_rounds") {
    value = "Standby";
    label =
      game.current_round === 0
        ? "Waiting for Round 1"
        : `Round ${game.current_round} ended`;
  } else if (game.status === "ended") {
    value = "Game Over";
    label = "Final results";
  } else {
    value = "Lobby";
    label = "Waiting for host";
  }

  return (
    <div className="text-center">
      <div className="text-[10px] uppercase tracking-[0.2em] text-muted">
        {label}
      </div>
      <div
        className={`text-2xl font-bold tabular-nums ${
          urgent ? "text-team-red" : "text-foreground"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
