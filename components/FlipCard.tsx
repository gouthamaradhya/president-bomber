"use client";

import { useState } from "react";
import { ROLE_DESCRIPTIONS, prettyRole, type Role, type Team } from "@/lib/game/types";

export function FlipCard({ team, role }: { team: Team | null; role: Role }) {
  const [revealed, setRevealed] = useState(false);
  const [showRole, setShowRole] = useState(false);

  const teamClass =
    team === "red" ? "team-red" : team === "blue" ? "team-blue" : "team-none";
  const teamLabel = team ? `${team.toUpperCase()} TEAM` : "NO TEAM";

  if (!revealed) {
    return (
      <div className="flex flex-col items-center gap-5">
        <div className="flip-card">
          <div className="flip-card-inner">
            <div
              className="flip-face"
              style={{ background: "linear-gradient(160deg,#1c2440,#0b1020)" }}
            >
              <div className="text-5xl mb-3">🔒</div>
              <p className="text-sm text-muted">Your secret card is hidden.</p>
              <p className="text-xs text-muted mt-1">
                Make sure nobody is looking.
              </p>
            </div>
          </div>
        </div>
        <button
          onClick={() => {
            setShowRole(false);
            setRevealed(true);
          }}
          className="pulse rounded-full bg-accent px-8 py-3 font-bold text-black"
        >
          Reveal Card
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-black/80 p-6"
      onClick={() => setRevealed(false)}
    >
      <div
        className={`flip-card ${showRole ? "is-flipped" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          setShowRole((s) => !s);
        }}
      >
        <div className="flip-card-inner">
          <div className={`flip-face ${teamClass}`}>
            <p className="text-xs uppercase tracking-[0.3em] opacity-80">
              Your Team
            </p>
            <p className="mt-3 text-4xl font-black">{teamLabel}</p>
            <p className="mt-8 text-xs opacity-80">Tap card to see your role</p>
          </div>
          <div className="flip-face flip-back">
            <p className="text-xs uppercase tracking-[0.3em] text-accent">
              Your Role
            </p>
            <p className="mt-3 text-3xl font-black">{prettyRole(role)}</p>
            <p className="mt-4 text-xs leading-relaxed text-muted">
              {ROLE_DESCRIPTIONS[role]}
            </p>
            <p className="mt-6 text-xs opacity-70">Tap card to flip back</p>
          </div>
        </div>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setRevealed(false);
        }}
        className="rounded-full border border-white/30 bg-white/10 px-8 py-3 font-bold text-white"
      >
        Hide
      </button>
      <p className="text-xs text-white/60">
        Tap anywhere outside the card to hide it
      </p>
    </div>
  );
}
