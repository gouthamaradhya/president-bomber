"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, clearSession, getToken } from "@/lib/session";
import { useRealtimeRefresh } from "@/components/realtime";
import { FlipCard } from "@/components/FlipCard";
import { RoundTimer } from "@/components/RoundTimer";
import { AbilityPanel } from "@/components/AbilityPanel";
import { RevealPanel, type RevealData } from "@/components/RevealPanel";
import { RulesButton, RulesSheet } from "@/components/RulesPanel";
import type { GameState, Role, Team } from "@/lib/game/types";

interface MeResponse {
  configured: boolean;
  isAdmin?: boolean;
  player: {
    id: string;
    first_name: string;
    last_name: string;
    room_id: number | null;
    is_leader: boolean;
    leader_team: Team | null;
  } | null;
  secret: { team: Team | null; role: Role; spy_fake_color: Team | null } | null;
  escortTargetName: string | null;
  roomDisrupted: boolean;
  abilityUses?: {
    analystLeft: number | null;
    disruptorLeft: number | null;
    bodyguardLeft: number | null;
  };
  limits?: {
    analystUsesPerRound: number | null;
    bodyguardUsesPerRound: number | null;
    disruptorUsesPerGame: number | null;
    bodyguardsPerTeam: number | null;
  };
  game: GameState | null;
}

type Tab = "card" | "ability";

export default function PlayPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [roster, setRoster] = useState<{ id: string; name: string }[]>([]);
  const [reveal, setReveal] = useState<RevealData | null>(null);
  const [tab, setTab] = useState<Tab>("card");
  const [loaded, setLoaded] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const load = useCallback(async () => {
    if (!getToken()) {
      router.replace("/register");
      return;
    }
    const r = await api<MeResponse>("/api/me");
    setLoaded(true);
    if (!r.data?.configured) {
      setMe(r.data ?? null);
      return;
    }
    if (!r.data.player) {
      clearSession();
      router.replace("/register");
      return;
    }
    setMe(r.data);

    const status = r.data.game?.status;
    if (status && status !== "lobby" && r.data.player.room_id) {
      const rr = await api<{ players: { id: string; name: string }[] }>(
        "/api/roster",
      );
      setRoster(rr.data?.players ?? []);
    } else {
      setRoster([]);
    }

    if (status === "ended") {
      const rev = await api<{ revealed: boolean; reveal: RevealData }>(
        "/api/reveal",
      );
      setReveal(rev.data?.revealed ? rev.data.reveal : null);
    } else {
      setReveal(null);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  useRealtimeRefresh(load, 5000);

  if (!loaded) {
    return (
      <main className="grid min-h-dvh place-items-center">
        <p className="text-muted">Loading…</p>
      </main>
    );
  }

  if (me && me.configured === false) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-6 text-center">
        <h1 className="text-xl font-bold">Setup required</h1>
        <p className="text-sm text-muted">
          The server is not configured yet. Add your Supabase keys to
          <code className="mx-1 rounded bg-surface-2 px-1">.env.local</code>
          and run the database schema.
        </p>
      </main>
    );
  }

  if (me?.isAdmin) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="text-5xl">🎛️</div>
        <h1 className="text-2xl font-black">You&apos;re a host</h1>
        <p className="text-sm text-muted">
          Hosts don&apos;t play. Run the game from the dashboard.
        </p>
        <Link
          href="/dashboard"
          className="mt-2 w-full rounded-xl bg-accent px-4 py-3 font-bold text-black"
        >
          Open Host Dashboard
        </Link>
        <p className="mt-6 text-xs text-muted">
          © {new Date().getFullYear()} Goutham
        </p>
      </main>
    );
  }

  const game = me?.game ?? null;
  const player = me?.player ?? null;
  const secret = me?.secret ?? null;
  const status = game?.status ?? "lobby";
  const role: Role = secret?.role ?? "none";

  const rulesConfig = {
    roundCount: game?.round_count ?? null,
    roundMinutes: game ? Math.round(game.round_duration_seconds / 60) : null,
    analystUsesPerRound: me?.limits?.analystUsesPerRound ?? null,
    bodyguardUsesPerRound: me?.limits?.bodyguardUsesPerRound ?? null,
    disruptorUsesPerGame: me?.limits?.disruptorUsesPerGame ?? null,
    bodyguardsPerTeam: me?.limits?.bodyguardsPerTeam ?? null,
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      {showRules && (
        <RulesSheet
          onClose={() => setShowRules(false)}
          config={rulesConfig}
          myRole={status === "lobby" ? null : role}
        />
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 grid grid-cols-3 items-center border-b border-border bg-background/90 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2 text-left">
          {player?.room_id ? (
            <span className="rounded-full border border-border bg-surface px-2 py-1 text-xs font-semibold">
              Room {player.room_id}
            </span>
          ) : (
            <span className="text-xs text-muted">No room</span>
          )}
          <RulesButton onClick={() => setShowRules(true)} compact />
        </div>
        <RoundTimer game={game} />
        <div className="text-right text-xs text-muted">
          {player ? player.first_name : ""}
          {player?.is_leader && (
            <span
              className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                player.leader_team === "red" ? "badge-red" : "badge-blue"
              }`}
            >
              LEADER
            </span>
          )}
        </div>
      </header>

      {me?.roomDisrupted && status === "in_round" && (
        <div className="bg-team-red/15 px-4 py-2 text-center text-xs font-semibold text-team-red">
          Room {player?.room_id} is disrupted — abilities here are disabled this
          round.
        </div>
      )}

      <div className="flex-1 p-4">
        {status === "lobby" && (
          <div className="mt-16 text-center">
            <div className="text-5xl">🎭</div>
            <h1 className="mt-4 text-2xl font-black">You&apos;re in!</h1>
            <p className="mt-2 text-muted">
              Waiting for the host to start the game…
            </p>
            <p className="mt-6 text-sm text-muted">
              Your card and abilities will appear here once roles are dealt.
            </p>
            <button
              onClick={() => setShowRules(true)}
              className="mt-8 w-full rounded-xl border border-accent bg-accent/10 px-4 py-3 font-semibold text-accent"
            >
              Read how to play
            </button>
          </div>
        )}

        {status !== "lobby" && (
          <>
            {status === "ended" && reveal && (
              <div className="mb-6">
                <RevealPanel data={reveal} />
              </div>
            )}

            {/* Tabs */}
            <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-border bg-surface p-1">
              <button
                onClick={() => setTab("card")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                  tab === "card" ? "bg-accent text-black" : "text-muted"
                }`}
              >
                My Card
              </button>
              <button
                onClick={() => setTab("ability")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                  tab === "ability" ? "bg-accent text-black" : "text-muted"
                }`}
              >
                Ability
              </button>
            </div>

            {tab === "card" && (
              <div className="mt-8 flex flex-col items-center gap-6">
                <FlipCard team={secret?.team ?? null} role={role} />
                <p className="text-center text-xs text-muted">
                  Front shows your team color. Tap the card to flip and see your
                  secret role.
                </p>
              </div>
            )}

            {tab === "ability" && (
              <AbilityPanel
                role={role}
                team={secret?.team ?? null}
                active={status === "in_round"}
                disrupted={!!me?.roomDisrupted}
                roster={roster}
                escortTargetName={me?.escortTargetName ?? null}
                spyFakeColor={secret?.spy_fake_color ?? null}
                analystUsesLeft={me?.abilityUses?.analystLeft ?? null}
                disruptorUsesLeft={me?.abilityUses?.disruptorLeft ?? null}
                bodyguardUsesLeft={me?.abilityUses?.bodyguardLeft ?? null}
                onChanged={load}
              />
            )}
          </>
        )}
      </div>

      {me?.isAdmin && (
        <footer className="border-t border-border p-4">
          <Link
            href="/dashboard"
            className="block w-full rounded-xl border border-accent bg-accent/10 px-4 py-3 text-center font-semibold text-accent"
          >
            Open Host Dashboard
          </Link>
        </footer>
      )}

      <p className="px-4 pb-4 pt-2 text-center text-xs text-muted">
        © {new Date().getFullYear()} Goutham
      </p>
    </main>
  );
}
