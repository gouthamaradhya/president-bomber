"use client";

import { useState } from "react";
import type { Team } from "@/lib/game/types";

export interface RevealData {
  president: { name: string; room: number | null } | null;
  bomber: { name: string; room: number | null } | null;
  presidentEscorts: string[];
  bomberEscorts: string[];
  sameRoom: boolean;
  winner: Team;
}

function Line({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wider text-muted">{label}</span>
      <span className="text-lg font-bold">{value}</span>
    </div>
  );
}

function WinnerBanner({ winner }: { winner: Team }) {
  return (
    <div
      className={`rounded-2xl p-6 text-center text-white ${
        winner === "red" ? "team-red" : "team-blue"
      }`}
    >
      <p className="text-xs uppercase tracking-[0.3em] opacity-80">Winner</p>
      <p className="mt-2 text-4xl font-black">{winner.toUpperCase()} TEAM</p>
    </div>
  );
}

/** Plain-language explanation of why the winner won, from the final state. */
function winReason(data: RevealData): string {
  if (!data.president || !data.bomber) {
    return "A VIP was never placed, so the President survives by default.";
  }
  if (!data.sameRoom) {
    return "President and Bomber ended in different rooms — the President got away.";
  }
  const p = data.presidentEscorts.length;
  const b = data.bomberEscorts.length;
  if (p > b) {
    return `Same room, but the President's ${p} bodyguard(s) outnumbered the Bomber's ${b} — the President is shielded.`;
  }
  return `Same room, and the Bomber's ${b} bodyguard(s) cancelled the President's ${p} — the Bomber gets through.`;
}

/** Full (non-staged) reveal, used on the player screen after the game ends. */
export function RevealPanel({ data }: { data: RevealData }) {
  return (
    <div className="space-y-4">
      <WinnerBanner winner={data.winner} />
      <p className="px-1 text-center text-sm text-muted">{winReason(data)}</p>
      <div className="grid gap-4 rounded-2xl border border-border bg-surface p-5">
        <Line
          label="President"
          value={
            data.president
              ? `${data.president.name} (Room ${data.president.room ?? "?"})`
              : "Unknown"
          }
        />
        <Line
          label="Bomber"
          value={
            data.bomber
              ? `${data.bomber.name} (Room ${data.bomber.room ?? "?"})`
              : "Unknown"
          }
        />
        <Line
          label="President's bodyguards"
          value={
            data.presidentEscorts.length
              ? data.presidentEscorts.join(", ")
              : "None"
          }
        />
        <Line
          label="Bomber's bodyguards"
          value={
            data.bomberEscorts.length ? data.bomberEscorts.join(", ") : "None"
          }
        />
      </div>
    </div>
  );
}

/** Staged reveal for the host dashboard: step through the big reveal. */
export function StagedReveal({
  data,
  onClose,
}: {
  data: RevealData;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);

  const steps = [
    {
      title: "The President was…",
      body: data.president
        ? `${data.president.name}  ·  Room ${data.president.room ?? "?"}`
        : "Unknown",
    },
    {
      title: "The Bomber was…",
      body: data.bomber
        ? `${data.bomber.name}  ·  Room ${data.bomber.room ?? "?"}`
        : "Unknown",
    },
    {
      title: "Bodyguards",
      body: (
        <div className="space-y-2 text-base">
          <p>
            President:{" "}
            <span className="font-semibold">
              {data.presidentEscorts.length
                ? data.presidentEscorts.join(", ")
                : "None"}
            </span>
          </p>
          <p>
            Bomber:{" "}
            <span className="font-semibold">
              {data.bomberEscorts.length
                ? data.bomberEscorts.join(", ")
                : "None"}
            </span>
          </p>
          <p className="text-sm text-muted">
            President &amp; Bomber were in{" "}
            {data.sameRoom ? "the SAME room" : "DIFFERENT rooms"}.
          </p>
        </div>
      ),
    },
  ];

  const isWinnerStep = step >= steps.length;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-6">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6">
        {!isWinnerStep ? (
          <>
            <p className="text-xs uppercase tracking-[0.3em] text-accent">
              Reveal {step + 1} / {steps.length + 1}
            </p>
            <h2 className="mt-3 text-2xl font-black">{steps[step].title}</h2>
            <div className="mt-4 text-xl">{steps[step].body}</div>
            <button
              onClick={() => setStep((s) => s + 1)}
              className="mt-8 w-full rounded-xl bg-accent px-4 py-3 font-bold text-black"
            >
              Next
            </button>
          </>
        ) : (
          <>
            <WinnerBanner winner={data.winner} />
            <p className="mt-3 text-center text-sm text-muted">
              {winReason(data)}
            </p>
            <button
              onClick={onClose}
              className="mt-6 w-full rounded-xl border border-border bg-surface-2 px-4 py-3 font-semibold"
            >
              Close
            </button>
          </>
        )}
      </div>
    </div>
  );
}
