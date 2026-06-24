"use client";

import { useMemo, useState } from "react";
import { api } from "@/lib/session";
import { ROLE_DESCRIPTIONS, prettyRole, type Role, type Team } from "@/lib/game/types";

interface RosterPlayer {
  id: string;
  name: string;
}

interface AbilityPanelProps {
  role: Role;
  team: Team | null;
  active: boolean; // game is in a round
  disrupted: boolean;
  roster: RosterPlayer[];
  escortTargetName: string | null;
  spyFakeColor: Team | null;
  analystUsesLeft: number | null; // reveals remaining this round (analyst)
  disruptorUsesLeft: number | null; // disrupts remaining this game (disruptor)
  bodyguardUsesLeft: number | null; // attach attempts remaining this round (escort)
  onChanged: () => void;
}

const inputCls =
  "w-full rounded-lg bg-surface-2 border border-border px-3 py-3 outline-none focus:border-accent placeholder:text-muted";
const ghostBtn =
  "w-full rounded-lg border border-border bg-surface-2 px-4 py-3 text-left hover:border-accent disabled:opacity-40";

function ColorBadge({ color }: { color: Team | null }) {
  if (color === "red")
    return (
      <span className="badge-red rounded-full px-3 py-1 text-sm font-bold">RED</span>
    );
  if (color === "blue")
    return (
      <span className="badge-blue rounded-full px-3 py-1 text-sm font-bold">
        BLUE
      </span>
    );
  return <span className="text-muted">Unknown</span>;
}

function PlayerPicker({
  roster,
  onPick,
  disabled,
  busy,
}: {
  roster: RosterPlayer[];
  onPick: (p: RosterPlayer) => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    const base = t
      ? roster.filter((p) => p.name.toLowerCase().includes(t))
      : roster;
    return base.slice(0, 10);
  }, [q, roster]);

  return (
    <div className="space-y-3">
      <input
        className={inputCls}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search players in your room…"
        disabled={disabled}
      />
      <div className="grid gap-2">
        {roster.length === 0 && (
          <p className="text-sm text-muted">No other players in your room yet.</p>
        )}
        {roster.length > 0 && filtered.length === 0 && (
          <p className="text-sm text-muted">No matches.</p>
        )}
        {filtered.map((p) => (
          <button
            key={p.id}
            className={ghostBtn}
            disabled={disabled || busy}
            onClick={() => onPick(p)}
          >
            {p.name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AbilityPanel({
  role,
  team,
  active,
  disrupted,
  roster,
  escortTargetName,
  spyFakeColor,
  analystUsesLeft,
  disruptorUsesLeft,
  bodyguardUsesLeft,
  onChanged,
}: AbilityPanelProps) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [revealResult, setRevealResult] = useState<{
    name: string;
    color: Team | null;
  } | null>(null);
  const [confirmDisrupt, setConfirmDisrupt] = useState(false);

  const canUse = active && !disrupted;
  const analystExhausted = analystUsesLeft !== null && analystUsesLeft <= 0;
  const disruptorExhausted =
    disruptorUsesLeft !== null && disruptorUsesLeft <= 0;
  const bodyguardExhausted =
    bodyguardUsesLeft !== null && bodyguardUsesLeft <= 0;

  function reset() {
    setMsg("");
    setError("");
  }

  async function setSpyColor(color: Team) {
    reset();
    setBusy(true);
    const r = await api<{ error?: string }>("/api/ability/spy-color", {
      method: "POST",
      body: JSON.stringify({ color }),
    });
    setBusy(false);
    if (!r.ok) setError(r.data.error ?? "Failed.");
    else {
      setMsg(`Analysts will now see you as ${color.toUpperCase()}.`);
      onChanged();
    }
  }

  async function doReveal(p: RosterPlayer) {
    reset();
    setRevealResult(null);
    setBusy(true);
    const r = await api<{ error?: string; name: string; color: Team | null }>(
      "/api/ability/analyst-reveal",
      { method: "POST", body: JSON.stringify({ targetPlayerId: p.id }) },
    );
    setBusy(false);
    if (!r.ok) setError(r.data.error ?? "Failed.");
    else setRevealResult({ name: r.data.name, color: r.data.color });
  }

  async function doAttach(p: RosterPlayer) {
    reset();
    setBusy(true);
    const r = await api<{ error?: string; targetName: string }>(
      "/api/ability/escort-attach",
      { method: "POST", body: JSON.stringify({ targetPlayerId: p.id }) },
    );
    setBusy(false);
    if (!r.ok) setError(r.data.error ?? "Failed.");
    else {
      setMsg(`You are now protecting ${r.data.targetName}.`);
      onChanged();
    }
  }

  async function doDetach() {
    reset();
    setBusy(true);
    const r = await api<{ error?: string }>("/api/ability/escort-detach", {
      method: "POST",
    });
    setBusy(false);
    if (!r.ok) setError(r.data.error ?? "Failed.");
    else {
      setMsg("You are no longer protecting anyone.");
      onChanged();
    }
  }

  async function doDisrupt() {
    reset();
    setBusy(true);
    const r = await api<{ error?: string }>("/api/ability/disrupt", {
      method: "POST",
    });
    setBusy(false);
    setConfirmDisrupt(false);
    if (!r.ok) setError(r.data.error ?? "Failed.");
    else {
      setMsg("Room disrupted! All abilities here are disabled this round.");
      onChanged();
    }
  }

  const header = (
    <div className="mb-4">
      <h2 className="text-lg font-bold">{prettyRole(role)} ability</h2>
      <p className="mt-1 text-sm text-muted">{ROLE_DESCRIPTIONS[role]}</p>
    </div>
  );

  const feedback = (
    <div className="mt-3 min-h-5">
      {error && <p className="text-sm text-team-red">{error}</p>}
      {msg && <p className="text-sm text-emerald-400">{msg}</p>}
    </div>
  );

  if (role === "none") {
    return (
      <div className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="text-lg font-bold">No special ability</h2>
        <p className="mt-1 text-sm text-muted">
          You have no role power. Blend in, build trust, and help your team win.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      {header}

      {disrupted && (
        <div className="mb-4 rounded-lg border border-team-red/50 bg-team-red/10 px-3 py-2 text-sm text-team-red">
          This room is disrupted. Your ability is disabled for this round.
        </div>
      )}
      {!active && !disrupted && (
        <div className="mb-4 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-muted">
          Abilities are only usable while a round is in progress.
        </div>
      )}

      {role === "spy" && (
        <div>
          <p className="mb-2 text-sm text-muted">
            Currently revealing as:{" "}
            <ColorBadge color={spyFakeColor ?? team} />
            {!spyFakeColor && (
              <span className="ml-1 text-xs">(your true color until you choose)</span>
            )}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              disabled={!canUse || busy}
              onClick={() => setSpyColor("red")}
              className="rounded-lg bg-team-red px-4 py-3 font-bold text-white disabled:opacity-40"
            >
              Reveal as RED
            </button>
            <button
              disabled={!canUse || busy}
              onClick={() => setSpyColor("blue")}
              className="rounded-lg bg-team-blue px-4 py-3 font-bold text-white disabled:opacity-40"
            >
              Reveal as BLUE
            </button>
          </div>
          {feedback}
        </div>
      )}

      {role === "analyst" && (
        <div>
          {analystUsesLeft !== null && (
            <p className="mb-2 text-sm text-muted">
              Reveals left this round:{" "}
              <span
                className={`font-bold ${
                  analystExhausted ? "text-team-red" : "text-accent"
                }`}
              >
                {analystUsesLeft}
              </span>
            </p>
          )}
          {analystExhausted && canUse && (
            <div className="mb-3 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-muted">
              You&apos;ve used all your reveals for this round. They reset next
              round.
            </div>
          )}
          <PlayerPicker
            roster={roster}
            onPick={doReveal}
            disabled={!canUse || analystExhausted}
            busy={busy}
          />
          {revealResult && (
            <div className="mt-4 rounded-lg border border-border bg-surface-2 px-4 py-3">
              <p className="text-sm text-muted">Revealed color</p>
              <p className="mt-1 flex items-center gap-2 text-lg font-bold">
                {revealResult.name} <ColorBadge color={revealResult.color} />
              </p>
            </div>
          )}
          {feedback}
        </div>
      )}

      {role === "escort" && (
        <div>
          {escortTargetName && (
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm">
                Protecting:{" "}
                <span className="font-semibold text-accent">
                  {escortTargetName}
                </span>
              </p>
              <button
                disabled={!canUse || busy}
                onClick={doDetach}
                className="shrink-0 rounded-lg border border-team-red/50 bg-team-red/10 px-3 py-1.5 text-xs font-semibold text-team-red disabled:opacity-40"
              >
                Stop protecting
              </button>
            </div>
          )}
          {bodyguardUsesLeft !== null && (
            <p className="mb-2 text-sm text-muted">
              Attaches left this round:{" "}
              <span
                className={`font-bold ${
                  bodyguardExhausted ? "text-team-red" : "text-accent"
                }`}
              >
                {bodyguardUsesLeft}
              </span>
            </p>
          )}
          {bodyguardExhausted && canUse ? (
            <div className="mb-3 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-muted">
              You&apos;ve used all your attaches for this round. They reset next
              round. Choose carefully!
            </div>
          ) : (
            <p className="mb-2 text-xs text-muted">
              {escortTargetName
                ? "Pick someone else to switch who you protect."
                : "Pick a player in your room to protect."}
            </p>
          )}
          <PlayerPicker
            roster={roster}
            onPick={doAttach}
            disabled={!canUse || bodyguardExhausted}
            busy={busy}
          />
          {feedback}
        </div>
      )}

      {role === "disruptor" && (
        <div>
          {disruptorUsesLeft !== null && (
            <p className="mb-2 text-sm text-muted">
              Disrupts left this game:{" "}
              <span
                className={`font-bold ${
                  disruptorExhausted ? "text-team-red" : "text-accent"
                }`}
              >
                {disruptorUsesLeft}
              </span>
            </p>
          )}
          {disruptorExhausted && canUse && (
            <div className="mb-3 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-muted">
              You&apos;ve used all your disrupts for this game.
            </div>
          )}
          {!confirmDisrupt ? (
            <button
              disabled={!canUse || busy || disruptorExhausted}
              onClick={() => setConfirmDisrupt(true)}
              className="w-full rounded-lg bg-team-red px-4 py-4 font-bold text-white disabled:opacity-40"
            >
              Disrupt this room
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted">
                Disable every ability in your room for the rest of this round?
                This cannot be undone until the round ends.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  disabled={busy}
                  onClick={doDisrupt}
                  className="rounded-lg bg-team-red px-4 py-3 font-bold text-white disabled:opacity-40"
                >
                  Confirm
                </button>
                <button
                  disabled={busy}
                  onClick={() => setConfirmDisrupt(false)}
                  className="rounded-lg border border-border bg-surface-2 px-4 py-3 font-semibold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          {feedback}
        </div>
      )}
    </div>
  );
}
