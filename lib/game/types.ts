export type Team = "red" | "blue";

export type Role =
  | "none"
  | "president"
  | "bomber"
  | "spy"
  | "escort"
  | "analyst"
  | "disruptor";

export type GameStatus = "lobby" | "between_rounds" | "in_round" | "ended";

export interface PlayerPublic {
  id: string;
  first_name: string;
  last_name: string;
  room_id: number | null;
  is_leader: boolean;
  leader_team: Team | null;
}

export interface PlayerSecret {
  team: Team | null;
  role: Role;
  spy_fake_color: Team | null;
}

export interface GameState {
  id: number;
  status: GameStatus;
  current_round: number;
  round_count: number;
  round_duration_seconds: number;
  round_started_at: string | null;
  round_ends_at: string | null;
  winner: Team | null;
  revealed: boolean;
}

export interface RoleCounts {
  spy: number;
  escort: number;
  analyst: number;
  disruptor: number;
}

export const ROLE_LABELS: Record<Role, string> = {
  none: "No Special Role",
  president: "President",
  bomber: "Bomber",
  spy: "Spy",
  escort: "Escort",
  analyst: "Analyst",
  disruptor: "Disruptor",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  none: "You have no special ability. Blend in, build trust, and help your team.",
  president: "You are the VIP of the Blue team. Survive by staying away from the Bomber (or get an Escort while the Bomber has none).",
  bomber: "You are the VIP of the Red team. Win by ending up in the same room as the President.",
  spy: "When an Analyst checks you, you can reveal a fake team color of your choosing.",
  analyst: "Truth-seeker. Pick a player in your room and reveal their true team color.",
  escort: "Attach yourself to a player to protect them. Red escorts cannot attach to the President; Blue escorts cannot attach to the Bomber.",
  disruptor: "Disable every ability in your room for the rest of the round.",
};

export function prettyRole(role: Role): string {
  return ROLE_LABELS[role] ?? role;
}
