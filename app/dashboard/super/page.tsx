"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, getToken } from "@/lib/session";
import { useRealtimeRefresh } from "@/components/realtime";
import { RoundTimer } from "@/components/RoundTimer";
import { StagedReveal, type RevealData } from "@/components/RevealPanel";
import { prettyRole, type GameState, type Role, type Team } from "@/lib/game/types";

const SUPER_PW_KEY = "pb_super_pw";

interface AdminPlayer {
  id: string;
  name: string;
  room_id: number | null;
  is_leader: boolean;
  leader_team: Team | null;
  team: Team | null;
  role: Role;
  spy_fake_color: Team | null;
  attached_to: string | null;
}

interface AdminState {
  players: AdminPlayer[];
  hosts: string[];
  settings: {
    spy: number;
    escort: number;
    analyst: number;
    disruptor: number;
    analyst_uses_per_round: number;
    escort_uses_per_round: number;
    disruptor_uses_per_game: number;
  } | null;
  game: GameState | null;
  rooms: { room_id: number; disrupted: boolean }[];
  suggestedCounts: {
    spy: number;
    escort: number;
    analyst: number;
    disruptor: number;
  };
  playerCount: number;
}

function TeamPill({ team }: { team: Team | null }) {
  if (team === "red")
    return <span className="badge-red rounded px-1.5 py-0.5 text-[10px] font-bold">RED</span>;
  if (team === "blue")
    return <span className="badge-blue rounded px-1.5 py-0.5 text-[10px] font-bold">BLUE</span>;
  return <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] text-muted">—</span>;
}

/* -------------------------------------------------------------------------- */
/* Password gate wrapper                                                      */
/* -------------------------------------------------------------------------- */

type Gate = "checking" | "need-password" | "unlocked" | "forbidden";

export default function SuperDashboardPage() {
  const [gate, setGate] = useState<Gate>("checking");
  const [pw, setPw] = useState("");
  const [pwInput, setPwInput] = useState("");
  const [pwError, setPwError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      if (!getToken()) {
        setGate("forbidden");
        return;
      }
      const r = await api<{ configured?: boolean; error?: string }>(
        "/api/admin/super-auth",
      );
      if (cancelled) return;
      if (r.status === 403 || r.data?.error) {
        setGate("forbidden");
        return;
      }
      if (!r.data.configured) {
        setGate("unlocked");
        return;
      }
      const saved =
        typeof window !== "undefined"
          ? window.sessionStorage.getItem(SUPER_PW_KEY)
          : null;
      if (saved) {
        const v = await api<{ ok?: boolean }>("/api/admin/super-auth", {
          method: "POST",
          body: JSON.stringify({ password: saved }),
        });
        if (!cancelled && v.ok) {
          setPw(saved);
          setGate("unlocked");
          return;
        }
        window.sessionStorage.removeItem(SUPER_PW_KEY);
      }
      if (!cancelled) setGate("need-password");
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  async function submitPw(e: React.FormEvent) {
    e.preventDefault();
    setPwError("");
    setSubmitting(true);
    const v = await api<{ ok?: boolean; error?: string }>(
      "/api/admin/super-auth",
      { method: "POST", body: JSON.stringify({ password: pwInput }) },
    );
    setSubmitting(false);
    if (!v.ok) {
      setPwError(v.data?.error ?? "Wrong password.");
      return;
    }
    window.sessionStorage.setItem(SUPER_PW_KEY, pwInput);
    setPw(pwInput);
    setGate("unlocked");
  }

  if (gate === "checking") {
    return (
      <main className="grid min-h-dvh place-items-center">
        <p className="text-muted">Loading…</p>
      </main>
    );
  }

  if (gate === "forbidden") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="text-xl font-bold">Host access only</h1>
        <p className="text-sm text-muted">
          The super admin dashboard is restricted to host accounts (admin email
          allowlist).
        </p>
        <Link href="/dashboard" className="mt-2 text-accent underline">
          Back to the projector dashboard
        </Link>
      </main>
    );
  }

  if (gate === "need-password") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="text-5xl">🔒</div>
        <h1 className="text-2xl font-black">Super admin</h1>
        <p className="text-sm text-muted">
          This view shows every team, role and bodyguard link. Enter the super
          admin password to continue.
        </p>
        <form onSubmit={submitPw} className="mt-2 w-full space-y-3">
          <input
            type="password"
            autoFocus
            value={pwInput}
            onChange={(e) => setPwInput(e.target.value)}
            placeholder="Super admin password"
            className="w-full rounded-xl border border-border bg-surface-2 px-4 py-3 text-center outline-none focus:border-accent"
          />
          {pwError && <p className="text-sm text-team-red">{pwError}</p>}
          <button
            type="submit"
            disabled={submitting || !pwInput}
            className="w-full rounded-xl bg-accent px-4 py-3 font-bold text-black disabled:opacity-40"
          >
            Unlock
          </button>
        </form>
        <Link href="/dashboard" className="mt-2 text-sm text-muted underline">
          ← Back to the projector dashboard
        </Link>
      </main>
    );
  }

  return <SuperDashboardInner pw={pw} />;
}

/* -------------------------------------------------------------------------- */
/* Full (secret-bearing) dashboard                                            */
/* -------------------------------------------------------------------------- */

function SuperDashboardInner({ pw }: { pw: string }) {
  const [state, setState] = useState<AdminState | null>(null);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState<RevealData | null>(null);
  const [showReveal, setShowReveal] = useState(false);

  // All admin calls from here carry the super-admin password header so the
  // secret-bearing /api/admin/state endpoint will serve us.
  const aApi = useCallback(
    <T,>(path: string, options: RequestInit = {}) =>
      api<T>(path, {
        ...options,
        headers: { ...(options.headers ?? {}), "x-super-password": pw },
      }),
    [pw],
  );

  // Settings form
  const initRef = useRef(false);
  const [form, setForm] = useState({
    spy: 0,
    escort: 0,
    analyst: 0,
    disruptor: 0,
    roundCount: 3,
    roundMinutes: 10,
    analystUsesPerRound: 3,
    bodyguardUsesPerRound: 1,
    disruptorUsesPerGame: 1,
  });

  const load = useCallback(async () => {
    if (!getToken()) {
      setAuthorized(false);
      setLoaded(true);
      return;
    }
    const r = await aApi<AdminState & { error?: string }>("/api/admin/state");
    setLoaded(true);
    if (r.status === 403 || r.status === 401 || r.data?.error) {
      setAuthorized(false);
      return;
    }
    setAuthorized(true);
    setState(r.data);

    if (!initRef.current && r.data) {
      const counts =
        r.data.settings &&
        (r.data.settings.spy ||
          r.data.settings.escort ||
          r.data.settings.analyst ||
          r.data.settings.disruptor)
          ? r.data.settings
          : r.data.suggestedCounts;
      setForm({
        spy: counts.spy,
        escort: counts.escort,
        analyst: counts.analyst,
        disruptor: counts.disruptor,
        roundCount: r.data.game?.round_count ?? 3,
        roundMinutes: Math.round((r.data.game?.round_duration_seconds ?? 600) / 60),
        analystUsesPerRound: r.data.settings?.analyst_uses_per_round ?? 3,
        bodyguardUsesPerRound: r.data.settings?.escort_uses_per_round ?? 1,
        disruptorUsesPerGame: r.data.settings?.disruptor_uses_per_game ?? 1,
      });
      initRef.current = true;
    }
  }, [aApi]);

  useEffect(() => {
    load();
  }, [load]);
  useRealtimeRefresh(load, 4000);

  async function post(path: string, body?: unknown) {
    setBusy(true);
    const r = await aApi<{ error?: string; reveal?: RevealData }>(path, {
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    });
    setBusy(false);
    if (!r.ok) {
      alert(r.data?.error ?? "Action failed.");
      return null;
    }
    await load();
    return r.data;
  }

  async function saveSettings() {
    await post("/api/admin/settings", {
      spy: form.spy,
      escort: form.escort,
      analyst: form.analyst,
      disruptor: form.disruptor,
      roundCount: form.roundCount,
      roundDurationSeconds: form.roundMinutes * 60,
      analystUsesPerRound: form.analystUsesPerRound,
      bodyguardUsesPerRound: form.bodyguardUsesPerRound,
      disruptorUsesPerGame: form.disruptorUsesPerGame,
    });
  }

  async function movePlayer(playerId: string, roomId: number, override = false) {
    setBusy(true);
    const r = await aApi<{
      error?: string;
      needsOverride?: boolean;
      chargeName?: string;
      movedEscorts?: string[];
    }>("/api/admin/move", {
      method: "POST",
      body: JSON.stringify({ playerId, roomId, override }),
    });
    setBusy(false);

    if (!r.ok) {
      if (r.data?.needsOverride) {
        const ok = confirm(
          `This bodyguard is protecting ${r.data.chargeName}. Moving them ` +
            `alone breaks the protection. Move anyway?`,
        );
        if (ok) await movePlayer(playerId, roomId, true);
        return;
      }
      alert(r.data?.error ?? "Action failed.");
      return;
    }

    await load();
    const moved = r.data?.movedEscorts;
    if (moved && moved.length > 0) {
      alert(
        `Their bodyguard also moves to Room ${roomId}: ${moved.join(", ")}.\n` +
          `Ask them to switch rooms in real life too.`,
      );
    }
  }

  function autofill() {
    if (!state) return;
    setForm((f) => ({
      ...f,
      ...state.suggestedCounts,
      bodyguardUsesPerRound: 1,
    }));
  }

  async function endGame() {
    if (!confirm("End the game and reveal the winner?")) return;
    const r = await post("/api/admin/end-game");
    if (r?.reveal) {
      setReveal(r.reveal);
      setShowReveal(true);
    }
  }

  async function openReveal() {
    const r = await aApi<{ revealed: boolean; reveal: RevealData }>("/api/reveal");
    if (r.data?.revealed) {
      setReveal(r.data.reveal);
      setShowReveal(true);
    }
  }

  async function resetGame(hard: boolean) {
    if (hard) {
      if (
        !confirm(
          "Wipe ALL registered players and game data for a brand new game? This cannot be undone.",
        )
      )
        return;
      if (!confirm("Are you absolutely sure? Every registration will be deleted."))
        return;
    } else if (!confirm("Reset to lobby? Players stay registered.")) {
      return;
    }
    initRef.current = false;
    await post("/api/admin/reset", hard ? { hard: true } : undefined);
  }

  if (!loaded) {
    return (
      <main className="grid min-h-dvh place-items-center">
        <p className="text-muted">Loading…</p>
      </main>
    );
  }

  if (authorized === false) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="text-xl font-bold">Host access only</h1>
        <p className="text-sm text-muted">
          This dashboard is restricted to host accounts (admin email allowlist).
        </p>
        <Link href="/dashboard" className="mt-2 text-accent underline">
          Back to the projector dashboard
        </Link>
      </main>
    );
  }

  const game = state?.game ?? null;
  const status = game?.status ?? "lobby";
  const players = state?.players ?? [];
  const nameOf = new Map(players.map((p) => [p.id, p.name]));
  const roomDisrupted = (room: number) =>
    state?.rooms.find((r) => r.room_id === room)?.disrupted ?? false;

  // Reverse lookup: for each protected player, who is escorting them.
  const escortsByTarget = new Map<string, string[]>();
  players.forEach((p) => {
    if (p.role === "escort" && p.attached_to) {
      const list = escortsByTarget.get(p.attached_to) ?? [];
      list.push(p.name);
      escortsByTarget.set(p.attached_to, list);
    }
  });

  const numInput =
    "w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-center outline-none focus:border-accent";

  return (
    <main className="mx-auto w-full max-w-5xl p-4 md:p-6">
      {showReveal && reveal && (
        <StagedReveal data={reveal} onClose={() => setShowReveal(false)} />
      )}

      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-black">
            Super Admin Dashboard
            <span className="ml-2 align-middle text-xs font-bold text-team-red">
              SECRETS VISIBLE
            </span>
          </h1>
          <p className="text-sm text-muted">
            {state?.playerCount ?? 0} players · status:{" "}
            <span className="font-semibold text-foreground">{status}</span>
            {state?.hosts && state.hosts.length > 0 && (
              <span className="ml-1">· hosts: {state.hosts.join(", ")}</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <RoundTimer game={game} />
          <Link
            href="/dashboard"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
          >
            Projector view
          </Link>
        </div>
      </header>

      {/* LOBBY */}
      {status === "lobby" && (
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-3 text-lg font-bold">Players ({players.length})</h2>
            <div className="max-h-80 space-y-1 overflow-y-auto">
              {players.length === 0 && (
                <p className="text-sm text-muted">No one has registered yet.</p>
              )}
              {players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 text-sm"
                >
                  <span>{p.name}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Role settings (per team)</h2>
              <button
                onClick={autofill}
                className="text-xs text-accent underline"
              >
                Auto-fill ({state?.playerCount ?? 0} players)
              </button>
            </div>
            <p className="mb-4 text-xs text-muted">
              President &amp; Bomber (1 each) are always assigned. These counts
              apply to both teams; remaining players get no special role.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {(["spy", "escort", "analyst", "disruptor"] as const).map((k) => (
                <label key={k} className="text-sm">
                  <span className="mb-1 block text-muted">{prettyRole(k)}</span>
                  <input
                    type="number"
                    min={0}
                    className={numInput}
                    value={form[k]}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [k]: Number(e.target.value) }))
                    }
                  />
                </label>
              ))}
              <label className="text-sm">
                <span className="mb-1 block text-muted">Rounds</span>
                <input
                  type="number"
                  min={1}
                  className={numInput}
                  value={form.roundCount}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, roundCount: Number(e.target.value) }))
                  }
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-muted">Minutes / round</span>
                <input
                  type="number"
                  min={1}
                  className={numInput}
                  value={form.roundMinutes}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, roundMinutes: Number(e.target.value) }))
                  }
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-muted">Analyst reveals / round</span>
                <input
                  type="number"
                  min={0}
                  className={numInput}
                  value={form.analystUsesPerRound}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      analystUsesPerRound: Number(e.target.value),
                    }))
                  }
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-muted">Bodyguard attaches / round</span>
                <input
                  type="number"
                  min={0}
                  className={numInput}
                  value={form.bodyguardUsesPerRound}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      bodyguardUsesPerRound: Number(e.target.value),
                    }))
                  }
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-muted">
                  Disruptor rounds / game
                </span>
                <input
                  type="number"
                  min={0}
                  max={form.roundCount}
                  className={numInput}
                  value={form.disruptorUsesPerGame}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      disruptorUsesPerGame: Number(e.target.value),
                    }))
                  }
                />
              </label>
            </div>
            <p className="mt-2 text-xs text-muted">
              Analyst reveals and Bodyguard attaches reset each round. Disruptor
              rounds is how many rounds each Disruptor may disrupt (max = total
              rounds).
            </p>

            <div className="mt-5 flex gap-3">
              <button
                onClick={saveSettings}
                disabled={busy}
                className="flex-1 rounded-lg border border-border bg-surface-2 px-4 py-3 font-semibold disabled:opacity-40"
              >
                Save settings
              </button>
              <button
                onClick={() => post("/api/admin/start-game")}
                disabled={busy || players.length < 2}
                className="flex-1 rounded-lg bg-accent px-4 py-3 font-bold text-black disabled:opacity-40"
              >
                Start game
              </button>
            </div>
          </div>
        </section>
      )}

      {/* IN GAME */}
      {status !== "lobby" && (
        <>
          <section className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-4">
            <span className="text-sm text-muted">
              Round {game?.current_round ?? 0} / {game?.round_count ?? 0}
            </span>
            {status === "in_round" ? (
              <button
                onClick={() => post("/api/admin/round", { action: "end" })}
                disabled={busy}
                className="rounded-lg border border-border bg-surface-2 px-4 py-2 font-semibold"
              >
                End round
              </button>
            ) : (
              status !== "ended" && (
                <button
                  onClick={() => post("/api/admin/round", { action: "start" })}
                  disabled={busy || (game?.current_round ?? 0) >= (game?.round_count ?? 0)}
                  className="rounded-lg bg-accent px-4 py-2 font-bold text-black disabled:opacity-40"
                >
                  Start round {(game?.current_round ?? 0) + 1}
                </button>
              )
            )}
            <div className="ml-auto flex gap-3">
              {status === "ended" ? (
                <button
                  onClick={openReveal}
                  className="rounded-lg border border-accent bg-accent/10 px-4 py-2 font-semibold text-accent"
                >
                  Show reveal
                </button>
              ) : (
                <button
                  onClick={endGame}
                  disabled={busy}
                  className="rounded-lg bg-team-red px-4 py-2 font-bold text-white disabled:opacity-40"
                >
                  End game
                </button>
              )}
              <button
                onClick={() => resetGame(false)}
                className="rounded-lg border border-border bg-surface-2 px-4 py-2 text-sm"
              >
                Reset to lobby
              </button>
            </div>
          </section>

          <section className="mb-6 rounded-2xl border border-border bg-surface p-4">
            <div className="flex flex-wrap items-end gap-4">
              <label className="text-sm">
                <span className="mb-1 block text-muted">Rounds</span>
                <input
                  type="number"
                  min={1}
                  className={`${numInput} w-24`}
                  value={form.roundCount}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, roundCount: Number(e.target.value) }))
                  }
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-muted">Minutes / round</span>
                <input
                  type="number"
                  min={1}
                  className={`${numInput} w-28`}
                  value={form.roundMinutes}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, roundMinutes: Number(e.target.value) }))
                  }
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-muted">Analyst / round</span>
                <input
                  type="number"
                  min={0}
                  className={`${numInput} w-24`}
                  value={form.analystUsesPerRound}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      analystUsesPerRound: Number(e.target.value),
                    }))
                  }
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-muted">Bodyguard / round</span>
                <input
                  type="number"
                  min={0}
                  className={`${numInput} w-24`}
                  value={form.bodyguardUsesPerRound}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      bodyguardUsesPerRound: Number(e.target.value),
                    }))
                  }
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-muted">Disruptor / game</span>
                <input
                  type="number"
                  min={0}
                  max={form.roundCount}
                  className={`${numInput} w-24`}
                  value={form.disruptorUsesPerGame}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      disruptorUsesPerGame: Number(e.target.value),
                    }))
                  }
                />
              </label>
              <button
                onClick={saveSettings}
                disabled={busy}
                className="rounded-lg border border-border bg-surface-2 px-4 py-2 font-semibold disabled:opacity-40"
              >
                Save settings
              </button>
              <p className="text-xs text-muted">
                Timing applies to the next round. Analyst resets each round;
                Disruptor count is per game.
              </p>
            </div>
          </section>

          <section className="grid gap-6 md:grid-cols-2">
            {[1, 2].map((room) => {
              const inRoom = players.filter((p) => p.room_id === room);
              return (
                <div
                  key={room}
                  className="rounded-2xl border border-border bg-surface p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-lg font-bold">
                      Room {room}{" "}
                      <span className="text-sm font-normal text-muted">
                        ({inRoom.length})
                      </span>
                    </h2>
                    {roomDisrupted(room) && (
                      <span className="badge-red rounded px-2 py-0.5 text-xs font-bold">
                        DISRUPTED
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    {inRoom.length === 0 && (
                      <p className="text-sm text-muted">Empty.</p>
                    )}
                    {inRoom.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-sm"
                      >
                        <TeamPill team={p.team} />
                        <span className="flex-1 truncate">
                          {p.name}
                          {p.is_leader && (
                            <span className="ml-1 text-[10px] font-bold text-accent">
                              ★LEADER
                            </span>
                          )}
                        </span>
                        <span className="text-xs text-muted">
                          {prettyRole(p.role)}
                          {p.role === "spy" && p.spy_fake_color && (
                            <span className="ml-1 italic">
                              (fakes {p.spy_fake_color})
                            </span>
                          )}
                          {p.role === "escort" && p.attached_to && (
                            <span className="ml-1 italic">
                              → {nameOf.get(p.attached_to) ?? "?"}
                            </span>
                          )}
                          {escortsByTarget.has(p.id) && (
                            <span className="ml-1 italic text-accent">
                              (guarded by {escortsByTarget.get(p.id)!.join(", ")})
                            </span>
                          )}
                        </span>
                        {status !== "ended" && (
                          <button
                            onClick={() => movePlayer(p.id, room === 1 ? 2 : 1)}
                            disabled={busy}
                            className="rounded border border-border px-2 py-1 text-xs hover:border-accent"
                          >
                            → R{room === 1 ? 2 : 1}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>

          {/* Unassigned players, if any */}
          {players.some((p) => p.room_id == null) && (
            <section className="mt-6 rounded-2xl border border-border bg-surface p-4">
              <h2 className="mb-2 text-lg font-bold">Unassigned</h2>
              <div className="space-y-1">
                {players
                  .filter((p) => p.room_id == null)
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-sm"
                    >
                      <TeamPill team={p.team} />
                      <span className="flex-1">{p.name}</span>
                      <button
                        onClick={() => movePlayer(p.id, 1)}
                        className="rounded border border-border px-2 py-1 text-xs"
                      >
                        → R1
                      </button>
                      <button
                        onClick={() => movePlayer(p.id, 2)}
                        className="rounded border border-border px-2 py-1 text-xs"
                      >
                        → R2
                      </button>
                    </div>
                  ))}
              </div>
            </section>
          )}
        </>
      )}

      <section className="mt-8 rounded-2xl border border-team-red/40 bg-team-red/5 p-4">
        <h2 className="text-sm font-bold text-team-red">Danger zone</h2>
        <p className="mt-1 text-xs text-muted">
          Wipe every registration and all game data to start a completely fresh
          game. Host accounts are kept so you stay logged in.
        </p>
        <button
          onClick={() => resetGame(true)}
          disabled={busy}
          className="mt-3 rounded-lg bg-team-red px-4 py-2 font-bold text-white disabled:opacity-40"
        >
          Clear all players &amp; data
        </button>
      </section>

      <footer className="mt-8 text-center text-xs text-muted">
        © {new Date().getFullYear()} Goutham
      </footer>
    </main>
  );
}
