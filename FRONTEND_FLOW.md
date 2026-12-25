# GameOver account-to-roster flow

Use the pinned Node 24.2.0 runtime in both repositories (`nvm use`).

## Local app

Start the backend with its existing PostgreSQL configuration and build/start commands. Start the client with `npm run dev`, at http://localhost:5173. Vite serves the interface and proxies /api to http://127.0.0.1:3007. The strict client port avoids silently changing the origin used by authentication.

Client options, supplied in .env.local or the shell:

- VITE_API_BASE_URL=/api/v1 (default): browser API prefix, including the version.
- GAMEOVER_API_TARGET=http://127.0.0.1:3007 (default): local Vite proxy target. This is a server-side dev setting, not a browser credential.

Backend ALLOWED_ORIGINS must include the exact client origin, for example http://localhost:5173 and http://127.0.0.1:5173. Cookies are HttpOnly and sent with credentials. The frontend does not persist the token returned by the API. Reload restores the session through GET /api/v1/auth/account. An expired session clears private UI and redirects to sign-in, preserving the intended local route.

Production requires the host to forward the /api/v1 prefix to the backend, or an explicitly configured same-site API URL with compatible CORS/cookies. Vite's dev proxy is not a production deployment rule. No production rewrite or deployment was performed in this change.

## User journey

Create an account or sign in. The dashboard and league lounge show real leagues and the user's own invitations/requests. Create a league, set draft/season times in the browser's local timezone, and choose a team. Private leagues invite registered users by email; public leagues accept join requests that the owner must approve. Members can accept invitations from the league lounge. The owner can explicitly confirm an early automatic draft after all accepted members have selected teams. The roster page then loads the selected team's persisted players.

Creating a league requires existing base NBA teams and players. The UI never silently seeds the application database or invents live statistics. Missing setup data, unavailable services, empty rosters and failed requests have explicit states. Dashboard activity uses real memberships; the earlier mock statistics are not presented as real results. Interactive pick-by-pick drafts, live NBA statistics and trades UI remain separate work.

## Browser verification

Install the development dependencies and the matching browser with `npx playwright install chromium --only-shell`. Run `npm run test:e2e` with Docker running. The test runner locates the backend at ../../gameover relative to this checkout, or GAMEOVER_SERVER_ROOT can select its path. It builds the backend, starts temporary Vite/Express servers, creates a fresh PostgreSQL 16 container in tmpfs, applies all migrations and seeds only that disposable database with clearly named test teams/players. It overrides the browser API prefix to /api/v1 so an existing .env cannot redirect test accounts to another API. Servers and container are removed afterward.

The tests exercise the actual browser -> same-origin Vite proxy -> Express -> PostgreSQL path for private invitations, public approvals, team selection, automatic drafting, reload persistence, sign-out, expired sessions and return-to-page sign-in. The error-retry case deliberately injects one 503 response; successful journeys do not mock APIs or persistence. Mobile overflow is checked at 320, 390 and 768px; desktop review uses 1440px. Screenshots contain disposable fixture players, not a live NBA feed. Physical-device testing and production connectivity remain unverified.

Optional test settings: GAMEOVER_BROWSER_CHANNEL selects an installed browser instead of Playwright's bundled one; GAMEOVER_E2E_OUTPUT saves review screenshots to an explicit folder. Default test artifacts are ignored under test-results/.

Build with `npm run build`; check code with `npm run lint`. Backend security and integrity tests remain available through npm test and npm run test:postgres in the backend checkout.


## CPU leagues and player profiles

League setup now separates total teams from CPU teams. Human capacity is the difference, including the owner. The Solo vs CPU preset reserves one human team and one CPU opponent; the custom controls support 2–30 total teams and 5–15 players per team. CPU teams cannot be claimed by members, and participate in the automatic draft. This does not introduce autonomous trade or season-simulation AI.

Click a roster player to open a keyboard-accessible profile with existing ratings, physical data, salary and draft position. Reusable illustrated avatars are now the default. Saved custom image URLs and featured artwork override them; failed images return to the illustration. League owners can set/remove portrait URLs for their league's player snapshots through Edit portrait. Changes do not modify other leagues.

Migration 0023 adds nullable image/NBA-ID fields to base players and league snapshots, plus a roster-size setting with the legacy default of 12. Provider player imports capture NbaDotComPlayerID when supplied. Player IDs remain available for identity matching, but the default portrait renderer no longer automatically requests NBA headshots. Every player gets an illustration even when no photo metadata exists. The legacy SportsData PhotoUrl field is deprecated: https://sportsdata.io/developers/data-dictionary/nba. NBA headshot URL shape was checked against https://www.nba.com/player/2544/lebron-james.


## Reusable illustrated avatars

The roster, lineup and appearance editor use pixel portraits drawn with SVG rectangles. The portrait and court sprite share the exact head layers from src/features/leagues/pixel-player.ts. These include face shapes, hair, beard, skin and hair palettes, expressions and headbands. Live player details and new box scores use each player’s saved tip-off appearance with a home or away jersey. Older results without stored avatar information remain readable. Rendering requires no image-generation call, remote avatar API, library dependency or per-player asset file. These are stand-in illustrations, not verified representations of players' real appearance.

The stable identity in avatar-model.ts prefers the provider playerId, then NBA ID, base-player ID and finally a normalized full name for older records. It intentionally ignores league-snapshot UUIDs. The same provider player therefore keeps the same character across leagues and metadata enrichment. Keep the version-one hash/layer names and variant-array order stable when expanding the library.

Override order: saved league portrait -> shared featured/star portrait -> local illustration. Add future star assets under public/portraits/ and map their stable identity keys to URLs in portrait-source.ts's STAR_PORTRAITS map. One shared entry can serve every league. There are no featured images in that map yet. Invalid or failed image sources fall back to the illustration; the default never fetches NBA photos automatically.

npm test now runs six frontend unit checks for cross-league identity, legacy metadata, variation across 600 players, artwork priority and unsafe/external default-image sources. The browser suite additionally checks thumbnail/profile consistency, custom artwork persistence/removal, failed-image recovery and a sixteen-character gallery without remote portrait requests. tests/fixtures/avatar-gallery.tsx and avatar-gallery.html are development test fixtures and are not included in the production build. The initial avatar library requires no migration. Saved appearance settings require migration 0024.


## Saved appearance settings

League owners can open a roster player and expand **Edit illustrated appearance** to adjust eight hair styles, five beard styles, six skin shades, hair colour, face shape, eyebrows, eyes, expression, headband and background. The local SVG preview updates immediately; Save appearance persists a bounded JSON recipe to that player in that league. The thumbnail and profile use the same saved recipe after refresh. Restore default illustration clears that saved recipe and returns to the stable v1 seed. Custom portrait URLs retain priority and are never cleared by appearance editing.

`PATCH /myleague/:leagueId/roster/player/:playerId/appearance` requires league owner/admin access and accepts `{ appearance: <partial recipe or null> }`. Unknown fields and out-of-range values are rejected. Updates are scoped to the league and player together. Migration 0024 adds nullable appearance JSON to base players and league snapshots; new leagues copy any reviewed base-player recipe. No existing players are modified by the migration. League edits do not change the base catalog or other leagues.

Defaults remain generated stand-ins until someone reviews and saves the real player's traits. No automated hairstyle/beard recognition, per-player likeness review, or roster-wide matching has been performed. There are no image-generation or paid avatar-service calls. Existing star artwork support remains available for later.

Verification adds recipe merging/invalid-data recovery, backend bounds validation, PostgreSQL persistence/scoping/reset, and browser editing/live preview/refresh/reset/non-owner rejection. The browser runner uses a newly created disposable Docker database, independent of development data.


## League lineups after the draft

Open **Your lineup** from league navigation, or **Set your lineup** from a drafted roster. Each team manager can choose PG/SG/SF/PF/C, swap players between starters and bench, order bench priority with keyboard-accessible buttons, and allocate exactly 240 whole team minutes. Each player is included once, has 0–48 minutes, and each starter has at least one minute. Inactive players remain on the bench at zero. Playing out of listed position is allowed with a visible note, since a drafted roster may not cover every position.

**Auto-select best lineup** immediately saves a deterministic, five-position assignment that maximizes overall ratings plus a 12-point position-fit bonus. It solves all positions together rather than choosing each greedily. Null ratings use 50. It excludes inactive players from play, selects up to five active bench players by overall rating for the rotation, distributes 240 minutes, and leaves further reserves at zero. The live game uses this saved rotation at tip-off.

Human lineup writes require that team's manager or an admin, even if a different human owns the league. League members can read lineups. League owners/admins can prepare missing or invalid CPU lineups, preserving already valid CPU lineups. CPU lineups are selected within the draft transaction for new drafts with at least five active players per CPU team. Existing drafts expose **Auto-select CPU lineups** when needed. Finished leagues are read only.

Endpoints under `/myleague/:leagueId/lineup`: `GET /:teamId`, `PUT /:teamId` with `{ lineup: [{ playerId, position, minutes }] }`, `POST /:teamId/auto`, and `POST /cpu/auto`. Writes lock the league and relevant team rows and verify the actual league roster before saving. Duplicate/missing/foreign players and invalid minute allocations fail without changing the saved lineup. GET reports stale lineups as unready so they can be rebuilt if the roster changes.

Migration 0025 adds a nullable JSON lineup to `my_league_teams`; base NBA lineups remain separate. Existing drafted rosters are preserved. Tests cover 5–15 player rotations, global position assignment, inactive players, ownership, scope, finished leagues, CPU draft setup, save/refresh, bench order and desktop/mobile layout. Use `npm run test:postgres` and `npm run test:e2e` for fresh disposable Docker databases; these runners do not target development data.


## League schedules, games and standings

**Schedule & standings** is available in league navigation and after lineup setup. The league owner/admin creates one round-robin schedule: one game per pairing for a short season, or two games with reversed home/away by default. Leagues with odd team counts have byes. These are numbered rounds, not real-calendar dates. Every team must have at least five active drafted players before schedule creation; saved human lineups are checked when that team's next game is played.

The owner/admin advances exactly one visible league game with **Play next game**. CPU and unclaimed teams auto-select a valid rotation if needed; human managers must save their own. The server locks the league and game, verifies schedule order and roster membership, and saves a versioned simulation result atomically. Retrying the same game ID returns its recorded result without advancing another game, including after season completion. Failed writes roll back the result, CPU setup and league status. Team removal is blocked once a schedule exists to preserve season history.

A seeded possession model uses saved minutes and player offense, defense, passing, rebounding, pace and IQ, falling back to overall or 50. It records player minutes, points, rebounds, assists, steals, blocks, turnovers, field goals, threes and free throws. Ties trigger five-minute overtime periods; overtime uses the starting five. The score equals summed player points, and a team's regulation minutes sum to 240 (plus 25 per overtime). The model uses simplified basketball rules. Minutes shown in the box score are the planned rotation minutes. Actual substitutions occur between plays. Existing base-NBA game and simulation routes remain separate.

Game results snapshot names, rotation slots and box scores, so later player/lineup edits do not rewrite history. The result page survives refresh and provides links to the next game and season. Standings derive only from completed league games and rank win percentage, point differential, points scored, then name. The first tip-off moves the league to active; the final one marks it finished and lineups become read only. Members can view league games and standings but cannot create schedules or advance games.

Migration 0026 adds `my_league_games` with league/team references, unique game order and score/result checks. Season endpoints under `/myleague/:leagueId/season`: `GET /`, `POST /schedule` with `{ legs: 1 | 2 }`, `GET /games/:gameId`, `POST /games/:gameId/play`. Schedule lists omit full result payloads; a game detail call returns its saved box score. There is no schedule reset/regeneration endpoint.

Tests cover even/odd schedules through 30 teams, all home/away pairings, deterministic simulation and overtime across 200 seeds, box-score conservation, owner and league boundaries, duplicate/concurrent requests, transactional rollback, history preservation, season completion, and browser save/refresh/mobile flows. The PostgreSQL and browser runners always create disposable test databases, independently of development data.


## Live broadcast

**Play next game** starts the current matchup. **Resume game** opens the same game after leaving. The league owner or an admin drives the simulation by watching. Other league members can watch saved possessions and wait at a possession boundary for the owner to advance. Spectators control their local viewing speed and may see a different point within a play.

The court, game clock, shot clock, score and event feed share one timeline. At 1× each second of game clock takes one real second, plus stoppages, period breaks and network time. Controls support pause, play, 1×, 2× and 4×. Reduced-motion preferences start playback paused. Each player can be selected with a pointer or keyboard for current points, rebounds and assists. Sprites use the roster illustration settings captured at tip-off.

Migration 0027 adds a nullable live JSON snapshot to my_league_games. Existing completed games retain their box scores. POST /games/:gameId/play under the season route validates the lineup, saves the rotation, ratings, seed, initial score and one pending possession. GET /games/:gameId returns the public live view or the final result. The seed and internal ratings are private. The schedule marks a started game with inProgress until it finishes.

After the animation, POST /games/:gameId/advance accepts only the current sequence number in a JSON object. The server applies that possession once, keeps twelve recent plays, and plans the next one. Repeating a sequence returns the current snapshot. A future sequence is rejected. The last non-tied period closes the game and saves the result in one transaction. Only completed scores count in the standings. Closing the page stops local playback. Session storage remembers playback position, pause and speed in the same tab when available. Another device can resume at the start of the current possession.

Regulation lasts four 12-minute periods. A defensive change of possession starts a 24-second clock and an offensive rebound resets it to 14 seconds. The clock stops for free throws. A tie after regulation starts five minutes of overtime with the starters. The broadcast models shooting fouls, two free throws, blocks, steals, passes, turnovers and rebounds. It does not model team foul bonuses, timeouts or foul-outs.

**Simulate to end** is available to the league owner and admins during a live game, including while paused. The confirmation pauses playback. Cancel or Escape restores the previous playback state. **Finish game** sends POST /games/:gameId/finish with no parameters. The server locks the game, completes the pending possession and runs the same simulation through any overtime in a single transaction. It saves the final box score once, updates the season and leaves the next scheduled game untouched. A retry returns the stored result. Unstarted games must be started first.

The browser test watches the opening and closing plays, pauses and reloads, interrupts one save, retries, and checks the final standings. It advances the middle possessions through the same server endpoint in a disposable test league. Unit checks cover cue timing, player attribution, scoring, clocks and rotations.

## Exhibition

Open **Exhibition** in the main navigation. A signed-in player can start a standalone game without setting up a league. The team picker covers both [NBA Finals participants](https://www.nba.com/news/history-nba-champions) for each Finals year from 1980 through 1999. The series record is the historical Finals score. Each team has eight fictional players and original arcade ratings. The OVR display is the rounded mean of the selected starters. Each club has an original pixel emblem. Alternate uniforms distinguish teams with similar colors.

Choose each franchise and Finals year independently, randomize a side, swap sides, or match the home team's historical opponent. Selecting an existing starter in another slot swaps positions. With healing off, one reserve per team sits out and the first available substitute fills any vacated starting slot. Playoff intensity increases defensive ratings, shortens rotations and slows possessions. Neutral court removes the small home shooting advantage. The playing style changes pace and three-point tendencies. These are arcade presets, not a full reconstruction of historical rules.

**Watch live** starts at tip-off with the chosen quarter length and shot clock. Offensive rebounds reset to 14 seconds. Ties go to five-minute overtime periods. **Simulate game** and **Simulate to end** use the same possession model. Rematches retain the setup and roll a fresh seed. Recent games lists the last ten starts for the current account, and direct links continue to work for older games.

Migration 0028 adds the separate exhibition_games table. GET /exhibition returns the team catalog and recent games. POST /exhibition accepts config and instant. GET /exhibition/:id reads a private game. POST /exhibition/:id/advance acknowledges the current sequence, and POST /exhibition/:id/finish saves the rest of the game atomically. League membership, schedules, standings and rosters are never modified.
