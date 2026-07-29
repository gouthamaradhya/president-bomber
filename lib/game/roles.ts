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
 * For a team of 10 this yields Bodyguard x1, Disruptor x1, Spy x2, Analyst x3,
 * leaving 2 players with no role (plus the VIP), and scales from there.
 *
 * Two deliberate choices:
 *  - Exactly ONE Bodyguard per team, which keeps the win rule simple: in a
 *    shared room Blue only wins when the King is guarded and the Assassin is
 *    not. More bodyguards turn the ending into an arithmetic puzzle.
 *  - A slice of players is left role-less on purpose. They can be room leaders
 *    (leaders prefer role-less players), and they make the crowd harder to read.
 */
export function defaultRoleCounts(totalPlayers: number): RoleCounts {
  const team = Math.floor(totalPlayers / 2);
  const afterVip = Math.max(0, team - 1); // king / assassin takes one slot
  if (afterVip === 0) {
    return { spy: 0, escort: 0, analyst: 0, disruptor: 0 };
  }
  const disruptor = Math.min(afterVip, Math.max(1, Math.round(team / 10)));
  let rem = afterVip - disruptor;

  const escort = rem > 0 ? 1 : 0;
  rem -= escort;

  const plain = Math.floor(rem * 0.3); // players left with no role
  const powered = rem - plain;
  const spy = Math.round(powered * 0.4);
  const analyst = Math.max(0, powered - spy);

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
 * Bomber), assigns roles per the supplied counts, and designates one Blue
 * leader (room 1) and one Red leader (room 2). Leaders are preferably players
 * with NO special role, so power roles and leadership land on different people
 * and more players get a responsibility.
 *
 * Room placement is otherwise RANDOM (rooms stay balanced in size). The only
 * guarantee is that each leader's room contains at least one Analyst of the
 * leader's own team (if any exist). President and Bomber can land in the same
 * room by chance, and same-team roles are not grouped together.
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

  // Choose leaders: a Blue (room 1) and a Red (room 2). Prefer a role-less
  // player so leadership spreads responsibility beyond the power roles; fall
  // back to any non-VIP, then to anyone. assignments are already in shuffled
  // order, so [0] is effectively a random pick within each preference tier.
  const pickLeader = (team: Team): Assignment | null => {
    const pool = assignments.filter((a) => a.team === team);
    if (pool.length === 0) return null;
    const roleless = pool.filter((a) => a.role === "none");
    if (roleless.length > 0) return roleless[0];
    const nonVip = pool.filter(
      (a) => a.role !== "president" && a.role !== "bomber",
    );
    return (nonVip.length > 0 ? nonVip : pool)[0];
  };

  const blueLeader = pickLeader("blue");
  const redLeader = pickLeader("red");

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

  // Guarantee at least one Analyst of the leader's team in the leader's room
  // (so each leader can verify colours locally). Nothing else is constrained.
  const ensureLeaderAnalyst = (team: Team, targetRoom: number) => {
    const satisfied = assignments.some(
      (a) =>
        a.team === team &&
        a.role === "analyst" &&
        room[a.playerId] === targetRoom,
    );
    if (satisfied) return;
    const candidate = assignments.find(
      (a) =>
        a.team === team &&
        a.role === "analyst" &&
        room[a.playerId] === undefined,
    );
    if (candidate) room[candidate.playerId] = targetRoom;
  };
  if (blueLeader) ensureLeaderAnalyst("blue", 1);
  if (redLeader) ensureLeaderAnalyst("red", 2);

  // Everyone else: random, but keep the two rooms balanced in size.
  const countIn = (r: number) =>
    Object.values(room).filter((v) => v === r).length;
  let r1 = countIn(1);
  let r2 = countIn(2);
  const rest = shuffle(
    assignments.filter((a) => room[a.playerId] === undefined),
  );
  for (const a of rest) {
    let target: number;
    if (r1 < r2) target = 1;
    else if (r2 < r1) target = 2;
    else target = Math.random() < 0.5 ? 1 : 2;
    room[a.playerId] = target;
    if (target === 1) r1++;
    else r2++;
  }

  for (const a of assignments) {
    a.room = room[a.playerId] ?? 1;
  }

  return assignments;
}
