"use client";

import { useEffect } from "react";
import { prettyRole, type Role } from "@/lib/game/types";

/**
 * Live rule numbers so the rules always match what the host configured. Any
 * field left null/undefined simply drops the sentence that would quote it.
 */
export interface RulesConfig {
  roundCount?: number | null;
  roundMinutes?: number | null;
  analystUsesPerRound?: number | null;
  bodyguardUsesPerRound?: number | null;
  disruptorUsesPerGame?: number | null;
  /** Bodyguards per team. At exactly 1 the win table collapses to 4 cases. */
  bodyguardsPerTeam?: number | null;
}

/** With one Bodyguard per team the outcomes are simple enough to list. */
function isSoloGuard(cfg: RulesConfig): boolean {
  return cfg.bodyguardsPerTeam === 1;
}

const ROLE_ORDER: Role[] = [
  "president",
  "bomber",
  "escort",
  "analyst",
  "spy",
  "disruptor",
  "none",
];

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Rule text per role, with the configured usage limits folded in. */
function roleRule(role: Role, cfg: RulesConfig): string {
  switch (role) {
    case "president":
      return isSoloGuard(cfg)
        ? "Blue's VIP. You survive if you end the game in a different room from the Assassin — or in the same room while your Bodyguard is protecting you and the Assassin has none."
        : "Blue's VIP. You survive if you end the game in a different room from the Assassin — or in the same room with more bodyguards than the Assassin has.";
    case "bomber":
      return isSoloGuard(cfg)
        ? "Red's VIP. You win by ending the game in the same room as the King — unless the King is protected by his Bodyguard and you have none."
        : "Red's VIP. You win by ending the game in the same room as the King, with at least as many bodyguards as the King has.";
    case "escort": {
      const limit =
        cfg.bodyguardUsesPerRound != null
          ? ` You can attach ${plural(cfg.bodyguardUsesPerRound, "time", "times")} per round, so choose carefully.`
          : "";
      const solo = isSoloGuard(cfg)
        ? " You are your team's only Bodyguard, so who you pick can decide the game."
        : "";
      return (
        "Pick a player in your room to protect. You automatically follow them when they change rooms, and your protection carries over between rounds until you switch or stop. Some players you simply can't protect." +
        solo +
        limit
      );
    }
    case "analyst": {
      const limit =
        cfg.analystUsesPerRound != null
          ? ` ${plural(cfg.analystUsesPerRound, "reveal", "reveals")} per round.`
          : "";
      return (
        "Truth-seeker. Pick a player in your room and see their true team color — unless they're a Spy." +
        limit
      );
    }
    case "spy":
      return "When an Analyst checks you, they see whichever color you picked in your Ability tab instead of your real one.";
    case "disruptor": {
      const limit =
        cfg.disruptorUsesPerGame != null
          ? ` Usable in ${plural(cfg.disruptorUsesPerGame, "round", "rounds")} per game.`
          : "";
      return (
        "Shut down every ability in your room for the rest of the round — including your own team's." +
        limit
      );
    }
    case "none":
      return "No special power, but you're just as important: you can be a room leader, and nobody can tell you apart from a VIP. Blend in, build trust, and vouch for people.";
  }
}

function roleAccent(role: Role): string {
  if (role === "president") return "text-team-blue";
  if (role === "bomber") return "text-team-red";
  return "text-accent";
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-accent">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** The rules themselves, usable inline or inside the sheet below. */
export function RulesContent({
  config = {},
  myRole = null,
}: {
  config?: RulesConfig;
  myRole?: Role | null;
}) {
  const rounds = config.roundCount ?? null;
  const minutes = config.roundMinutes ?? null;

  return (
    <div className="space-y-4">
      <Section title="The goal">
        <p className="text-sm leading-relaxed text-muted">
          Everyone is secretly split into two teams and spread across{" "}
          <strong className="text-foreground">Room 1</strong> and{" "}
          <strong className="text-foreground">Room 2</strong>.{" "}
          <strong className="text-team-blue">Blue</strong> hides and protects the{" "}
          <strong className="text-team-blue">King</strong>.{" "}
          <strong className="text-team-red">Red</strong> wants its{" "}
          <strong className="text-team-red">Assassin</strong> to corner the King.
          Nobody knows who anybody really is — you can claim to be anything.
        </p>
      </Section>

      <Section title="How a round works">
        <ol className="list-inside list-decimal space-y-2 text-sm leading-relaxed text-muted">
          <li>
            {rounds && minutes
              ? `The game runs ${plural(rounds, "round", "rounds")} of ${minutes} minutes each.`
              : "The game runs a few timed rounds."}{" "}
            Talk to the people in your room, ask questions, lie, and use your
            ability.
          </li>
          <li>
            Each room has a <strong className="text-accent">leader</strong> (one
            Blue, one Red). When the round ends they advise which people should
            be swapped to the other room.
          </li>
          <li>
            Only the <strong className="text-foreground">host</strong> actually
            moves players. Watch your screen — your room number changes when you
            are moved.
          </li>
          <li>
            After the final round every role is revealed and the winning team is
            announced.
          </li>
        </ol>
      </Section>

      <Section title="Who wins">
        {isSoloGuard(config) ? (
          <>
            <p className="mb-3 text-sm leading-relaxed text-muted">
              Each team has exactly{" "}
              <strong className="text-foreground">one Bodyguard</strong>, so at
              the final whistle there are only four possibilities:
            </p>
            <ul className="space-y-2 text-sm leading-relaxed">
              <li className="rounded-lg bg-surface-2 px-3 py-2">
                <span className="badge-blue mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold">
                  BLUE
                </span>
                King and Assassin are in{" "}
                <strong className="text-foreground">different rooms</strong> —
                the King is out of reach.
              </li>
              <li className="rounded-lg bg-surface-2 px-3 py-2">
                <span className="badge-blue mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold">
                  BLUE
                </span>
                Same room, the{" "}
                <strong className="text-foreground">King is guarded</strong> and
                the Assassin is <strong className="text-foreground">not</strong>{" "}
                — the Bodyguard stops the hit.
              </li>
              <li className="rounded-lg bg-surface-2 px-3 py-2">
                <span className="badge-red mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold">
                  RED
                </span>
                Same room and{" "}
                <strong className="text-foreground">both are guarded</strong> —
                the two Bodyguards take each other out and the Assassin gets
                through.
              </li>
              <li className="rounded-lg bg-surface-2 px-3 py-2">
                <span className="badge-red mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold">
                  RED
                </span>
                Same room and the{" "}
                <strong className="text-foreground">King is unguarded</strong> —
                nothing stands in the way.
              </li>
            </ul>
            <p className="mt-3 text-xs text-muted">
              In short: Blue needs the rooms split, or the King guarded while the
              Assassin is not. Everything else is a Red win. A Bodyguard only
              counts if they end up in the same room as the person they protect.
            </p>
          </>
        ) : (
          <>
            <ul className="space-y-2 text-sm leading-relaxed">
              <li className="rounded-lg bg-surface-2 px-3 py-2">
                <span className="badge-blue mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold">
                  BLUE
                </span>
                King and Assassin end in{" "}
                <strong className="text-foreground">different rooms</strong>.
              </li>
              <li className="rounded-lg bg-surface-2 px-3 py-2">
                <span className="badge-blue mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold">
                  BLUE
                </span>
                Same room, but the King has{" "}
                <strong className="text-foreground">more bodyguards</strong> than
                the Assassin.
              </li>
              <li className="rounded-lg bg-surface-2 px-3 py-2">
                <span className="badge-red mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold">
                  RED
                </span>
                Same room, and the Assassin has{" "}
                <strong className="text-foreground">as many or more</strong>{" "}
                bodyguards — a tie goes to Red, because matching bodyguards
                cancel each other out.
              </li>
            </ul>
            <p className="mt-3 text-xs text-muted">
              Only bodyguards standing in the same room as the person they
              protect are counted.
            </p>
          </>
        )}
      </Section>

      <Section title="Roles">
        <div className="space-y-3">
          {ROLE_ORDER.map((role) => {
            const mine = myRole === role;
            return (
              <div
                key={role}
                className={`rounded-lg px-3 py-2 ${
                  mine
                    ? "border border-accent bg-accent/10"
                    : "bg-surface-2"
                }`}
              >
                <p className={`text-sm font-bold ${roleAccent(role)}`}>
                  {prettyRole(role)}
                  {mine && (
                    <span className="ml-2 rounded bg-accent px-1.5 py-0.5 text-[10px] font-bold text-black">
                      YOU
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {roleRule(role, config)}
                </p>
              </div>
            );
          })}
        </div>
      </Section>

      <Section title="Good to know">
        <ul className="list-inside list-disc space-y-2 text-sm leading-relaxed text-muted">
          <li>
            Abilities only work{" "}
            <strong className="text-foreground">while a round is live</strong>,
            and only on players in your own room.
          </li>
          <li>
            If a <strong className="text-accent">Disruptor</strong> hits your
            room, nobody there can use any ability until the round ends.
          </li>
          <li>
            Your card is secret. Tap{" "}
            <strong className="text-foreground">Reveal</strong> only when nobody
            is peeking, then tap the card to flip between your team color and
            your role.
          </li>
          <li>
            Lying is part of the game — any player can claim any color or role.
            An Analyst&apos;s reveal is the only hard evidence, and even that
            fails against a Spy.
          </li>
        </ul>
      </Section>
    </div>
  );
}

/** Full-screen, scrollable rules overlay for a quick mid-game look. */
export function RulesSheet({
  onClose,
  config = {},
  myRole = null,
}: {
  onClose: () => void;
  config?: RulesConfig;
  myRole?: Role | null;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-border bg-background px-4 py-3">
          <h2 className="text-lg font-black">How to play</h2>
          <button
            onClick={onClose}
            className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm font-semibold"
          >
            Close
          </button>
        </header>
        <div className="flex-1 overflow-y-auto bg-background p-4 pb-10">
          <RulesContent config={config} myRole={myRole} />
        </div>
      </div>
    </div>
  );
}

/** Small header button that opens the rules. */
export function RulesButton({
  onClick,
  compact = false,
}: {
  onClick: () => void;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <button
        onClick={onClick}
        aria-label="How to play"
        title="How to play"
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-border bg-surface text-sm font-bold text-accent"
      >
        ?
      </button>
    );
  }
  return (
    <button
      onClick={onClick}
      className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
    >
      Rules
    </button>
  );
}
