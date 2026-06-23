import type { Team } from "./types";

export interface WinnerInput {
  presidentRoom: number | null;
  bomberRoom: number | null;
  presidentEscorted: boolean;
  bomberEscorted: boolean;
}

/**
 * Win rules:
 *  - President & Bomber in different rooms              -> BLUE wins
 *  - Same room, President escorted & Bomber not         -> BLUE wins
 *  - Same room, otherwise (incl. both escorted)         -> RED wins
 */
export function determineWinner(input: WinnerInput): Team {
  const { presidentRoom, bomberRoom, presidentEscorted, bomberEscorted } =
    input;

  // If either VIP is missing/unplaced, default to Blue (President survives).
  if (presidentRoom == null || bomberRoom == null) return "blue";

  if (presidentRoom !== bomberRoom) return "blue";
  if (presidentEscorted && !bomberEscorted) return "blue";
  return "red";
}
