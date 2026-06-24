import type { Team } from "./types";

export interface WinnerInput {
  presidentRoom: number | null;
  bomberRoom: number | null;
  /** Bodyguards in the SAME room as, and attached to, the President. */
  presidentGuards: number;
  /** Bodyguards in the SAME room as, and attached to, the Bomber. */
  bomberGuards: number;
}

/**
 * Win rules:
 *  - President & Bomber in different rooms                  -> BLUE wins
 *  - Same room, President has MORE bodyguards than Bomber   -> BLUE wins
 *  - Same room, guards tie OR Bomber has more              -> RED wins
 *
 * Model: each Red bodyguard knocks out one Blue bodyguard. If at least one
 * Blue bodyguard is left standing, the President is shielded (Blue). If the
 * Bomber's guards match or outnumber the President's, every shield is removed
 * and the Bomber reaches the President (Red).
 */
export function determineWinner(input: WinnerInput): Team {
  const { presidentRoom, bomberRoom, presidentGuards, bomberGuards } = input;

  // If either VIP is missing/unplaced, default to Blue (President survives).
  if (presidentRoom == null || bomberRoom == null) return "blue";

  if (presidentRoom !== bomberRoom) return "blue";
  return presidentGuards > bomberGuards ? "blue" : "red";
}
