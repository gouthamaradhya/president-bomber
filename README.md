# President & Bomber

A mobile-first web app to run the live **President & Bomber** team game: hidden
roles, bluffing, room shuffles over timed rounds, and a dramatic winner reveal.

Built with **Next.js (App Router) + TypeScript + Tailwind CSS** and **Supabase**
(Postgres + Realtime). Designed to run entirely on free tiers (Vercel Hobby +
Supabase Free) and comfortably handle ~30–60 players.

---

## How the game works

- Two teams: **Red** (has the **Bomber**) and **Blue** (has the **President**).
- Extra roles per team: **Spy, Bodyguard, Analyst, Disruptor** (and many players
  have no special role).
- Players are split across **2 rooms**. Each round (default 3 × 10 min) they
  talk, bluff, and use abilities. Between rounds the **host** moves "hostages"
  between rooms (room leaders only advise; they have no app powers).
- **Abilities**
  - **Spy** – choose a fake color that Analysts will see instead of the truth.
  - **Analyst** – reveal the true team color of a player **in their room** (a Spy
    shows their chosen fake color).
  - **Bodyguard** – protect a player by guarding them. A **Red** Bodyguard cannot
    protect the President; a **Blue** Bodyguard cannot protect the Bomber.
  - **Disruptor** – disable every ability in their room for the rest of the
    round (reverts next round).
- **Win conditions** (evaluated at End Game):
  - President & Bomber in **different rooms** → **Blue wins**.
  - Same room, President guarded & Bomber not → **Blue wins**.
  - Same room, otherwise (incl. both guarded) → **Red wins**.

## Architecture / security

Secrecy is essential, so **secret data never reaches the browser directly**:

- Secret tables (`player_secrets`, `player_auth`, `escort_attachments`,
  `settings`) have **RLS with no client policies** — they are only accessed by
  the server via the Supabase **service-role key** inside `app/api/*` route
  handlers that enforce all game rules.
- Public tables (`players` (names/room only), `game_state`, `room_state`) are
  readable by clients and published to **Supabase Realtime** so the UI updates
  promptly. The browser uses realtime only as a "something changed, refetch"
  signal.
- Identity is a random **session token** stored in `localStorage`. Host access
  is granted to emails listed in `ADMIN_EMAILS`.

---

## Setup

### 1. Prerequisites
- Node.js 20+ (this project was built with Node 24).
- A free [Supabase](https://supabase.com) project.

### 2. Create the database
In the Supabase dashboard → **SQL Editor**, paste and run
[`supabase/schema.sql`](supabase/schema.sql). It creates all tables, seeds the
singleton rows, sets up RLS, and enables realtime.

### 3. Configure environment
Copy `.env.example` to `.env.local` and fill in (Supabase → Project Settings →
API):

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY    # keep secret!
ADMIN_EMAILS=host1@nokia.com,host2@nokia.com
SUPER_ADMIN_PASSWORD=pick-a-strong-password        # gates the super admin view
```

### 4. Run locally
```
npm install
npm run dev
```
Open http://localhost:3000. Register (with a `@nokia.com` email). If your email
is in `ADMIN_EMAILS`, you'll see an **Open Host Dashboard** button.

### Two dashboards
- **/dashboard** — the **projector dashboard**, safe to show the whole room. It
  runs the game (settings, rounds, start/end, move players, reset to lobby, and
  the end-game reveal) but never shows any player's team, role or bodyguard
  links. Moves are "silent" so shuffling players never exposes who guards whom.
- **/dashboard/super** — the **super admin dashboard** (teams, roles, spy fakes,
  bodyguard links, danger zone). Reached from a button on the projector
  dashboard and gated by `SUPER_ADMIN_PASSWORD`. The secret-bearing data is also
  withheld server-side until the password is supplied.

---

## Running an event

1. Brief the players with the rules deck (below), or point them at the in-app
   rules.
2. Players open the site and register; they land in the waiting room.
3. Host opens **/dashboard**, sets role counts (use **Auto-fill** to derive them
   from the player count) and round settings, then **Start game**.
4. Host clicks **Start round**; the countdown begins on every player's screen.
   Players use their **Ability** tab.
5. On **End round**, the host moves hostages between rooms, then starts the next
   round.
6. After the final round, **End game** computes and reveals the winner
   (King → Assassin → bodyguards → winning team).
7. **Reset** returns everyone to the lobby (registrations are kept) for another
   game.

---

## Rules for players

**In the app.** A "How to play" sheet is one tap away from everywhere: the `?`
button in the player header (lobby, mid-round and after the reveal), the
**Read how to play** button on the waiting screen, a **Rules** button on the
projector dashboard, and a link on the register page. It quotes the host's real
settings — round length, ability limits, and the simplified win table when there
is exactly one Bodyguard per team.

**Slide deck.** [`docs/King-and-Assassin-Rules.pptx`](docs/King-and-Assassin-Rules.pptx)
is a 10-slide briefing (with speaker notes) for the projector. Regenerate it
whenever the settings change:

```
npm run make:ppt
npm run make:ppt -- --rounds=4 --minutes=8 --reveals=2 --url=king.vercel.app
```

Flags: `--rounds`, `--minutes`, `--bodyguards` (per team), `--attaches` (per
round), `--reveals` (per round), `--disrupts` (per game), `--url`, `--out`.

---

## Deploy to Vercel (free)

Two options — both need the env vars from step 3 added under
**Vercel → Project → Settings → Environment Variables**.

**A. Vercel CLI (no Git required):**
```
npx vercel        # first run links/creates the project
npx vercel --prod
```

**B. Git import:** push this folder to GitHub/GitLab and "Import Project" in the
Vercel dashboard.

> Note: Vercel's Hobby plan is intended for non-commercial use; fine for an
> internal event. For very large crowds (hundreds+ concurrent) consider a paid
> tier or a small VM.

## Project structure

```
app/
  api/                 Secure route handlers (service-role; enforce game rules)
  register/            Registration + waiting entry
  play/                Player screen (flip card, timer, ability tab, reveal)
  dashboard/           Host controls (lobby, settings, rounds, rooms, reveal)
components/            FlipCard, RoundTimer, AbilityPanel, RevealPanel, realtime
lib/
  game/                types, role assignment, winner logic
  supabase/            admin (server) + browser (realtime) clients
  auth.ts session.ts   identity + admin guard + client fetch helper
supabase/schema.sql    Database schema (run once)
```
