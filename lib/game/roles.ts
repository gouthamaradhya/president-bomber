import type { Role, RoleCounts, Team } from "./types";

export interface Assignment {
  playerId: string;
  team: Team;
  role: Role;
  room: number;
  isLeader: boolean;
  leaderTeam: Team | null;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Suggested per-team role counts derived from the total number of players.
 * Reproduces the 20-player example (per team of 10: Spy x2, Escort x3,
 * Analyst x3, Disruptor x1) and scales for larger games.
 */
export function defaultRoleCounts(totalPlayers: number): RoleCounts {
  const team = Math.floor(totalPlayers / 2);
  const afterVip = Math.max(0, team - 1); // president / bomber takes one slot
  if (afterVip === 0) {
    return { spy: 0, escort: 0, analyst: 0, disruptor: 0 };
  }
  const disruptor = Math.min(afterVip, Math.max(1, Math.round(team / 10)));
  const rem = afterVip - disruptor;
  const spy = Math.round(rem * 0.25);
  let escort = Math.round(rem * 0.375);
  let analyst = rem - spy - escort;
  if (analyst < 0) {
    analyst = 0;
    escort = Math.max(0, rem - spy);
  }
  return { spy, escort, analyst, disruptor };
}

function buildTeamRoles(size: number, team: Team, counts: RoleCounts): Role[] {
  const roles: Role[] = [];
  if (size <= 0) return roles;
  roles.push(team === "blue" ? "president" : "bomber");
  const order: [Role, number][] = [
    ["disruptor", counts.disruptor],
    ["spy", counts.spy],
    ["escort", counts.escort],
    ["analyst", counts.analyst],
  ];
  for (const [role, count] of order) {
    for (let i = 0; i < count && roles.length < size; i++) {
      roles.push(role);
    }
  }
  while (roles.length < size) roles.push("none");
  return shuffle(roles);
}

/**
 * Splits players into two ~equal teams (Blue holds the President, Red the
 * Bomber), assigns roles per the supplied counts, distributes everyone across
 * two balanced rooms, and designates one Blue leader (room 1) and one Red
 * leader (room 2), preferring non-VIP players as leaders.
 */
export function assignRolesAndRooms(
  playerIds: string[],
  counts: RoleCounts,
): Assignment[] {
  const shuffled = shuffle(playerIds);
  const n = shuffled.length;
  const blueSize = Math.ceil(n / 2);
  const blueIds = shuffled.slice(0, blueSize);
  const redIds = shuffled.slice(blueSize);

  const blueRoles = buildTeamRoles(blueIds.length, "blue", counts);
  const redRoles = buildTeamRoles(redIds.length, "red", counts);

  const assignments: Assignment[] = [];

  blueIds.forEach((id, i) =>
    assignments.push({
      playerId: id,
      team: "blue",
      role: blueRoles[i],
      room: 0,
      isLeader: false,
      leaderTeam: null,
    }),
  );
  redIds.forEach((id, i) =>
    assignments.push({
      playerId: id,
      team: "red",
      role: redRoles[i],
      room: 0,
      isLeader: false,
      leaderTeam: null,
    }),
  );

  // Choose leaders: a Blue (room 1) and a Red (room 2), avoiding the VIPs.
  const pickLeader = (team: Team): Assignment | null => {
    const pool = assignments.filter((a) => a.team === team);
    if (pool.length === 0) return null;
    const nonVip = pool.filter(
      (a) => a.role !== "president" && a.role !== "bomber",
    );
    const chosen = (nonVip.length > 0 ? nonVip : pool)[0];
    return chosen;
  };

  const blueLeader = pickLeader("blue");
  const redLeader = pickLeader("red");

  // Place leaders into their rooms first to guarantee composition.
  const room: Record<string, number> = {};
  if (blueLeader) {
    blueLeader.isLeader = true;
    blueLeader.leaderTeam = "blue";
    room[blueLeader.playerId] = 1;
  }
  if (redLeader) {
    redLeader.isLeader = true;
    redLeader.leaderTeam = "red";
    room[redLeader.playerId] = 2;
  }

  let r1 = blueLeader ? 1 : 0;
  let r2 = redLeader ? 1 : 0;
  const rest = shuffle(
    assignments.filter((a) => room[a.playerId] === undefined),
  );
  for (const a of rest) {
    if (r1 <= r2) {
      room[a.playerId] = 1;
      r1++;
    } else {
      room[a.playerId] = 2;
      r2++;
    }
  }

  for (const a of assignments) {
    a.room = room[a.playerId] ?? 1;
  }

  return assignments;
}
