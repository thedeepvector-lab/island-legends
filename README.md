# Island Legends: The Lost Archipelago

A cozy 3D island adventure for the browser, built from the *Island Legends Game Design & Development Script*.
The player repairs a boat, gathers, crafts, farms, builds a home island, fishes, sails to seven islands and
re-awakens an ancient tide-gate.

**Stack:** Next.js 16 (App Router, TypeScript) · Three.js · **Turso / libSQL** (instead of PostgreSQL) · **Clerk** (sign-in)

![Village green](docs/screenshots/village-green.png)

| | |
|---|---|
| ![Title page](docs/screenshots/title.png) | ![Sea chart](docs/screenshots/sea-chart.png) |
| ![Old dock](docs/screenshots/old-dock.png) | ![Crafting](docs/screenshots/crafting.png) |

## Run it in two minutes (no accounts needed)

```bash
npm install
cp .env.example .env.local
# in .env.local set:  ISLAND_GUEST_MODE=1
npm run dev
```

Open <http://localhost:3000>. Guest mode gives you one local player and a local database file (`local.db`),
so you can try everything before creating any accounts. Guest mode is ignored in production builds.

## Set up Clerk (sign-in)

1. Create an application at <https://dashboard.clerk.com>.
2. Copy the two API keys into `.env.local`:

   ```
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
   CLERK_SECRET_KEY=sk_...
   ```
3. Remove `ISLAND_GUEST_MODE` (a Clerk key always wins over guest mode).
4. Restart. `/play` now redirects signed-out visitors to `/sign-in`.

Only the opaque Clerk user id is stored in the game database. The display name is whatever the child types
in the character creator; no email address is read or shown.

## Set up Turso (database)

```bash
turso db create island-legends
turso db show island-legends --url        # -> TURSO_DATABASE_URL
turso db tokens create island-legends     # -> TURSO_AUTH_TOKEN
npm run db:migrate                        # optional: tables are also created on first request
```

Leave `TURSO_DATABASE_URL=file:./local.db` for local development.

## Deploy

Any Node host works. On Vercel: import the repository and add the four environment variables
(`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`) plus the
four `NEXT_PUBLIC_CLERK_*_URL` lines from `.env.example`. A production build without Clerk keys shows a setup
notice instead of the game.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | 58 automated tests (see below) |
| `npm run typecheck` | TypeScript, strict mode |
| `npm run db:migrate` | Apply database migrations |
| `npx tsx scripts/mapcheck.ts hearthhome` | Print an ASCII map of an island and check reachability |

## What is in the game

Everything in Appendix D (MVP) of the design document, plus most of the "content alpha" list.

| Design section | Built |
|---|---|
| §2 Story | Prologue and chapters 1–5: 18 main quests with an ending, 27 quests in all |
| §5 World | 7 islands. Hearthhome follows the 256 m coordinate plan exactly (tested) |
| §6 Onboarding | The 10-step first-30-minutes script, one instruction at a time, with a guide beam |
| §7 Controls | Keyboard + mouse, touch stick + action button, pinch zoom, remappable keys, collision-aware follow camera, six-state interaction machine |
| §8 Progression | 6 ranks, 4 skills, optional energy bonus (never blocks play), friendship |
| §9 Gathering, crafting, inventory | 17 node types, 36 recipes in 6 categories, 5 stations, stacking, sorting, safe overflow, protected quest items, storage crates |
| §10 Building, farming | Ghost preview (green/red plus words), 1 m grid, 90° rotation, move, pick up with full refund, 22 structures, island rating with advice, 4 crops grown on server timestamps, rain, rain barrels |
| §11 Sailing | 4 boat tiers, sea chart with fog, guided or steered voyages, floating crates, bottles and fish |
| §12 Fishing, wildlife, collection | Cast → bite → keep-in-zone reel, 13 fish, day/night species, 9 creatures with idle/wander/flee/sleep, 76-entry collection journal with milestone rewards |
| §13 Quests, NPCs | Main, resident, discovery, collection and challenge quests; 5 NPCs with dialogue, gifts, shop |
| §14 Hazards, dungeon | Steam Walk (Ember Key) and the Moonlit Ruins: entrance, weaving colonnade, moonbeam hazard, symbol puzzle, reward chest, homeward exit |
| §16 Economy | Shells, Star Shards, Reputation, immutable ledger. No real-money purchases |
| §17 UI | HUD, inventory, crafting, build, world map, journal, collection, settings, plus dialogue, shop, storage, home, notice board |
| §18 Art, audio | Original low-poly models built in code; synthesised music, ambience and effects with four volume sliders; Low/Medium/High quality; reduced-effects mode |
| §19–20 Architecture, data, API | The suggested source layout, typed events, all ten entities, the listed REST routes |
| §22 Security | Server-authoritative rules, idempotency keys, rate limiting, minimal personal data, migrations |
| §23 QA | Automated tests for inventory, crafting, quest rewards, placement, save/reload and a full-story playthrough |

### Deliberately left for later

The design document itself says to add these only after the solo loop is solid (§15, §25, Appendix D):

- **Multiplayer:** friend visits, guestbook, trading, co-op tasks, emotes, public showcase. The `trades`
  table and the `/api/trades` and `/api/islands/:id/visit` routes are therefore not present.
- **Combat with enemies.** Hazards and the puzzle dungeon are in; attack/dodge encounters are not.
- **Monetisation.** There is none. Cosmetics are earned.
- **Lantern Tide** and **Community Dock Build** events (both lean on multiplayer). Driftwood Festival and
  Rare Fish Season are live.
- **glTF asset pipeline, Rapier physics, Colyseus, Redis, CDN.** Models are generated in code and collision
  uses simple shapes, so none of these are needed yet.
- **Seasons.** There is a day/night cycle and weather, but no seasonal calendar.

Item icons are emoji shown on styled tiles rather than drawn artwork.

## How it works

```
src/app            Next.js routes: title page, /play, /help, sign-in, API
src/proxy.ts       Clerk session check (Next 16 "proxy" convention)
src/shared         Game rules and content shared by server and browser
  items.ts         item catalogue (Appendix B ids kept)
  content.ts       recipes, structures, crops, fish, NPCs, quests, ranks, shop
  world.ts         island definitions, terrain function, seeded layout generation
  rules.ts         every player action as a validated state change
  rating.ts        island rating
src/server         Turso access, repository, auth, HTTP helpers
src/game/core      client store and network client
src/game/engine    Three.js: world, player, camera, interaction, building, fishing, sailing, audio
src/game/ui        React HUD, menus, dialogue, help
tests              Vitest suites
```

**The server owns the save.** The browser sends *intent* ("gather node X", "craft 3 rope"), never results.
Each request runs inside one Turso write transaction:

1. look up the idempotency key (a repeated request returns the first answer and changes nothing)
2. load the player's rows into a `GameState`
3. run `applyAction` from `src/shared/rules.ts` (range, tool tier, node state, cooldown, ingredients,
   station, capacity, bounds, collision, route requirements …)
4. write only the sections that changed, append ledger rows, store the idempotency key, commit

The browser uses the same shared code only to *preview* (ghost colour, missing-ingredient text), so the
explanation a child sees is always the server's real rule.

### API

| Route | Purpose |
|---|---|
| `GET /api/player` | Load profile and save |
| `POST /api/player` | Profile, settings, inventory housekeeping, NPC talk, gifts, shop, home upgrade |
| `GET /api/world/:id` | Island manifest (only islands the player has reached) |
| `POST /api/interactions/gather` | Gather a resource |
| `POST /api/interactions` | Inspect, discover, fish |
| `POST /api/crafting` | Craft |
| `POST /api/buildings` | Place, move, pick up |
| `POST /api/farming` | Prepare, plant, water, harvest |
| `POST /api/quests/:id/progress` | Accept, hand in a step, cancel |
| `POST /api/travel` | Depart, collect a sea event, arrive |

Every POST body is `{ type, payload, pos, key }` where `key` is the idempotency key.

### Database tables

`players`, `inventory`, `islands`, `structures`, `resource_nodes`, `quest_states`, `discoveries`,
`friendships`, `ledger` (append-only, protected by triggers), `idempotency_keys`, `schema_migrations`.
Save data is versioned (`save_version`) with a migration hook in `rules.ts`.

## Tests

```bash
npm test
```

- **Full-story playthrough:** a scripted player finishes all 18 main quests through the real rules and a
  real libSQL database, proving the tutorial chain and every chapter can be completed without a soft-lock.
- **Rules:** stacking and overflow, protected items, missing-ingredient messages, station range, tool tiers,
  cooldowns, placement (grid, bounds, water, paths, collisions, rotation), move and refund, crop growth
  offline, fishing, request cancellation.
- **Persistence:** idempotent replays, five simultaneous craft requests yielding exactly one result, ledger
  totals matching balances, save equality after reload.
- **World:** every NPC, landmark, quest object and resource on every island is reachable on foot from the
  landing; locked areas stay closed until their puzzle is solved; the home island matches the coordinate plan.

## What was and was not verified

Checked in a headless Chrome build of the production bundle: character creation, the tutorial through the
real UI, gathering, farming, crafting, building and editing, storage, shop, requests, fishing, a steered
voyage, the ruins puzzle and hazards, settings, phone landscape and portrait layouts, reload persistence.
No console errors were seen.

Not checked, so please test before sharing widely:

- **A real Clerk sign-in.** The build with Clerk keys was only smoke-tested (pages render, `/play`
  redirects, APIs return 401 when signed out). Signing in with a real account was not possible in the
  build environment.
- **A hosted Turso database.** Tests ran against libSQL files, the same engine and client library.
- **Real devices.** Frame rate was not measured on physical phones, tablets or low-end laptops, and Safari
  and Firefox were not run.
- **Sound** was not listened to; it is generated by code and could not be heard in the build environment.
- The request rate limiter is per server instance (in memory), which is fine for one server and loose
  across many.

## Tuning the game

All numbers live in data: gather times and yields in `NODE_TYPES` (`world.ts`), recipes, crop times, fish
tables, quest rewards and shop prices in `content.ts`. Change a number, run `npm test`, and the playthrough
test will tell you if the story can still be finished.
